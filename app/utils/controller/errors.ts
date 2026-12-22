// Local imports
import type { ErrorResponse } from "@geode/opengeodeweb-back/opengeodeweb_back_typed_schemas.js";
import type { Message } from "@ogw_front/types/ui";
import { toErrorResponse } from "@ogw_shared/utils/error_response";

const FIRST_ERROR_STATUS = 400;
const LAST_ERROR_STATUS = 599;

type ErrorCause = Pick<ErrorResponse, "code" | "name">;

class ControllerError extends Error {
  public readonly code?: ErrorCause["code"];
  // The name stays the class of the error
  public readonly errorName?: ErrorCause["name"];

  public constructor(message: Message, cause?: ErrorCause) {
    super(message);
    this.name = "ControllerError";
    this.code = cause?.code;
    this.errorName = cause?.name;
  }
}

function need<Value>(action: string, field: string, value: Value | undefined): Value {
  if (value === undefined) {
    throw new ControllerError(`${action} needs ${field}`);
  }
  return value;
}

function errorMessage(error: unknown): Message {
  return toErrorResponse(error).description;
}

// The HTTP status behind an error. None for an error without a code.
// A viewer error can carry its own status, otherwise its code is negative and it has none either
function errorCause(error: unknown): ErrorCause | undefined {
  const { code, name } = toErrorResponse(error);
  if (code < FIRST_ERROR_STATUS || code > LAST_ERROR_STATUS) {
    return undefined;
  }
  if (error instanceof ControllerError) {
    return { code, name: error.errorName ?? name };
  }
  return { code, name };
}

export { type ErrorCause, ControllerError, errorCause, errorMessage, need };
