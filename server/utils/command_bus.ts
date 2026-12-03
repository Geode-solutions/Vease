// Third party imports
import { createError } from "h3";

interface ControllerCommand {
  requestId: string;
  command: string;
  params: unknown;
  // Ms the server waits for the reply: relative, as the browser clock may differ from the server's
  timeout: number;
}

type ControllerReply =
  // oxlint-disable-next-line eslint/id-length -- `ok` is the reply field shared with the browser
  | { requestId: string; ok: true; result: unknown }
  // oxlint-disable-next-line eslint/id-length -- `ok` is the reply field shared with the browser
  | { requestId: string; ok: false; error: string };

interface CommandSink {
  push: (message: string) => void | Promise<void>;
}

interface PendingRequest {
  command: string;
  resolve: (result: unknown) => void;
  reject: (error: Error) => void;
  timer: ReturnType<typeof setTimeout>;
  sink: CommandSink;
}

const COMMAND_TIMEOUT_MS = 30_000;
// Vease opens its tab a few seconds after its server starts: a command sent meanwhile waits for it
const SUBSCRIBER_WAIT_MS = 20_000;
const LONG_COMMAND_TIMEOUT_MS = 120_000;
const SERVICE_UNAVAILABLE = 503;

// Every open Vease tab subscribes; commands go to the most recent one still open
const sinks: CommandSink[] = [];
const pending = new Map<string, PendingRequest>();
// Commands waiting for a first subscriber
const subscriberWaiters = new Set<() => void>();

function wakeSubscriberWaiters(): void {
  for (const wake of subscriberWaiters) {
    wake();
  }
}

function notReadyError(): Error {
  return createError({
    statusCode: SERVICE_UNAVAILABLE,
    statusMessage: "Service Unavailable",
    message:
      "Vease is not ready: the application is not open, or its window did not finish loading. " +
      "Open Vease or wait for it, then retry",
  });
}

// The browser may still run what it already received, so the caller must not take it as not done
function connectionLostError(command: string): Error {
  return new Error(
    `Lost the connection to Vease while it ran the "${command}" command: it may have been applied, check the current state before trying again`,
  );
}

function rejectPendingOf(sink: CommandSink): void {
  for (const [requestId, request] of pending) {
    if (request.sink === sink) {
      clearTimeout(request.timer);
      request.reject(connectionLostError(request.command));
      pending.delete(requestId);
    }
  }
}

function subscribeCommands(sink: CommandSink): () => void {
  sinks.push(sink);
  wakeSubscriberWaiters();
  return () => {
    const index = sinks.indexOf(sink);
    if (index === -1) {
      return;
    }
    sinks.splice(index, 1);
    rejectPendingOf(sink);
  };
}

// oxlint-disable-next-line promise-function-async -- the promise is settled by the browser reply, not by awaiting
function sendCommand<Result>(
  sink: CommandSink,
  command: string,
  params: unknown,
  options: { timeout?: number },
): Promise<Result> {
  const { timeout = COMMAND_TIMEOUT_MS } = options;
  const requestId = crypto.randomUUID();
  const message: ControllerCommand = { requestId, command, params, timeout };

  // oxlint-disable-next-line promise/avoid-new -- the promise is settled later by resolveReply or the timeout
  return new Promise<Result>((resolve, reject) => {
    const timer = setTimeout(() => {
      pending.delete(requestId);
      reject(new Error(`Vease did not answer the "${command}" command in time`));
    }, timeout);
    pending.set(requestId, {
      command,
      resolve: (result) => {
        // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the caller picks the result type the browser replies with
        resolve(result as Result);
      },
      reject,
      timer,
      sink,
    });
    function fail(error: unknown): void {
      clearTimeout(timer);
      pending.delete(requestId);
      if (error instanceof Error) {
        reject(error);
      } else {
        reject(new Error(String(error)));
      }
    }
    try {
      // oxlint-disable-next-line promise/prefer-await-to-then promise/prefer-await-to-callbacks -- the executor cannot be async
      Promise.resolve(sink.push(JSON.stringify(message))).catch(fail);
    } catch (error) {
      fail(error);
    }
  });
}

async function waitForSubscriber(): Promise<CommandSink> {
  // oxlint-disable-next-line promise/avoid-new -- settled by the next subscription or the wait limit
  await new Promise<void>((resolve) => {
    let timer: ReturnType<typeof setTimeout> | undefined = undefined;
    function wake(): void {
      clearTimeout(timer);
      subscriberWaiters.delete(wake);
      resolve();
    }
    timer = setTimeout(wake, SUBSCRIBER_WAIT_MS);
    subscriberWaiters.add(wake);
  });
  const sink = sinks.at(-1);
  if (sink === undefined) {
    throw notReadyError();
  }
  return sink;
}

async function sendOnceSubscribed<Result>(
  command: string,
  params: unknown,
  options: { timeout?: number },
): Promise<Result> {
  const sink = await waitForSubscriber();
  const result = await sendCommand<Result>(sink, command, params, options);
  return result;
}

// Pushes at once when Vease is open, so that commands reach it in the order they were sent
// oxlint-disable-next-line promise-function-async -- an async function would push after a tick
function dispatchCommand<Result = unknown>(
  command: string,
  params: unknown,
  options: { timeout?: number } = {},
): Promise<Result> {
  const sink = sinks.at(-1);
  if (sink === undefined) {
    return sendOnceSubscribed<Result>(command, params, options);
  }
  return sendCommand<Result>(sink, command, params, options);
}

function resolveReply(reply: ControllerReply): void {
  const request = pending.get(reply.requestId);
  if (request === undefined) {
    return;
  }
  clearTimeout(request.timer);
  pending.delete(reply.requestId);
  if (reply.ok) {
    request.resolve(reply.result);
  } else {
    request.reject(new Error(reply.error));
  }
}

function resetCommandBus(): void {
  sinks.length = 0;
  wakeSubscriberWaiters();
  for (const request of pending.values()) {
    clearTimeout(request.timer);
  }
  pending.clear();
}

export {
  COMMAND_TIMEOUT_MS,
  LONG_COMMAND_TIMEOUT_MS,
  SUBSCRIBER_WAIT_MS,
  dispatchCommand,
  resetCommandBus,
  resolveReply,
  subscribeCommands,
};
export type { CommandSink, ControllerCommand, ControllerReply };
