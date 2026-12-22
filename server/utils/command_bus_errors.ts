// Third party imports
import { createError } from "h3";

// Local imports
import type { ControllerReply } from "@vease_server/utils/command_bus_types";

type FailedReply = Extract<ControllerReply, { error: string }>;

const SERVICE_UNAVAILABLE = 503;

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

// The caller gets the status of the request that failed in the browser, when it has one
function replyError({ error, code, name }: FailedReply): Error {
  if (code === undefined) {
    return new Error(error);
  }
  return createError({ statusCode: code, statusMessage: name, message: error });
}

export { connectionLostError, notReadyError, replyError, timeoutError };
