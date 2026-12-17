// Third party imports
import { createError } from "h3";

// Local imports
import type {
  CommandOptions,
  CommandSink,
  ControllerCommand,
  ControllerReply,
  PendingRequest,
} from "@vease_server/utils/command_bus_types";

const COMMAND_TIMEOUT_MS = 30_000;
// Vease opens its tab a few seconds after its server starts: a command sent meanwhile waits for it
const SUBSCRIBER_WAIT_MS = 20_000;
const LONG_COMMAND_TIMEOUT_MS = 120_000;
// How long a timed out command waited on by its caller may still reply: a late reply can be lost, or the command hang
const LATE_REPLY_WAIT_MS = 600_000;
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

function timeoutError(command: string): Error {
  return new Error(
    `Vease did not answer the "${command}" command in time: it may still be running, check the current state before trying again`,
  );
}

function rejectPendingOf(sink: CommandSink): void {
  for (const [requestId, request] of pending) {
    if (request.sink === sink) {
      clearTimeout(request.timer);
      request.reject(connectionLostError(request.command));
      pending.delete(requestId);
      request.onSettled?.();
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

// The caller waits for the late reply, but not forever
function waitForLateReply(requestId: string): void {
  const request = pending.get(requestId);
  if (request === undefined) {
    return;
  }
  request.timer = setTimeout(() => {
    pending.delete(requestId);
    request.onSettled?.();
  }, LATE_REPLY_WAIT_MS);
}

// oxlint-disable-next-line promise-function-async -- the promise is settled by the browser reply, not by awaiting
function sendCommand<Result>(
  sink: CommandSink,
  command: string,
  params: unknown,
  options: CommandOptions,
): Promise<Result> {
  const { timeout = COMMAND_TIMEOUT_MS, onSettled } = options;
  const requestId = crypto.randomUUID();
  const message: ControllerCommand = { requestId, command, params, timeout };

  // oxlint-disable-next-line promise/avoid-new -- the promise is settled later by resolveReply or the timeout
  return new Promise<Result>((resolve, reject) => {
    const timer = setTimeout(() => {
      // The browser may still run it: a caller waiting for it to settle keeps the request until its late reply
      if (onSettled === undefined) {
        pending.delete(requestId);
      } else {
        waitForLateReply(requestId);
      }
      reject(timeoutError(command));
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
      onSettled,
    });
    function fail(error: unknown): void {
      const request = pending.get(requestId);
      if (request !== undefined) {
        clearTimeout(request.timer);
        pending.delete(requestId);
        onSettled?.();
      }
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
  options: CommandOptions,
): Promise<Result> {
  let sink: CommandSink | undefined = undefined;
  try {
    sink = await waitForSubscriber();
  } catch (error) {
    options.onSettled?.();
    throw error;
  }
  const result = await sendCommand<Result>(sink, command, params, options);
  return result;
}

// Pushes at once when Vease is open, so that commands reach it in the order they were sent
// oxlint-disable-next-line promise-function-async -- an async function would push after a tick
function dispatchCommand<Result = unknown>(
  command: string,
  params: unknown,
  options: CommandOptions = {},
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
  // After the timeout the promise is already rejected: the late reply only settles the request
  if (reply.ok) {
    request.resolve(reply.result);
  } else {
    request.reject(new Error(reply.error));
  }
  request.onSettled?.();
}

function resetCommandBus(): void {
  sinks.length = 0;
  wakeSubscriberWaiters();
  const requests = [...pending.values()];
  pending.clear();
  for (const request of requests) {
    clearTimeout(request.timer);
    request.onSettled?.();
  }
}

export {
  COMMAND_TIMEOUT_MS,
  LATE_REPLY_WAIT_MS,
  LONG_COMMAND_TIMEOUT_MS,
  SUBSCRIBER_WAIT_MS,
  dispatchCommand,
  resetCommandBus,
  resolveReply,
  subscribeCommands,
};
