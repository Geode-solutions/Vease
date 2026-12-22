// Local imports
import { isHttpErrorStatus, toErrorResponse } from "@ogw_shared/utils/error_response";
import type { ErrorResponse } from "@geode/opengeodeweb-back/opengeodeweb_back_typed_schemas.js";
import type { Message } from "@ogw_front/types/ui";

type ErrorStatus = Pick<ErrorResponse, "code" | "name">;

const REFUSED: ErrorStatus = { code: 400, name: "Bad Request" };
// The command is right, but Vease could not run it
const FAILED: ErrorStatus = { code: 500, name: "Internal Server Error" };

// By default, Vease refuses the command: its caller must change it
class ControllerError extends Error {
  public readonly code: ErrorStatus["code"];
  // The name stays the class of the error
  public readonly errorName: ErrorStatus["name"];

  public constructor(message: Message, status: ErrorStatus = REFUSED) {
    super(message);
    this.name = "ControllerError";
    this.code = status.code;
    this.errorName = status.name;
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
function errorStatus(error: unknown): ErrorStatus | undefined {
  const { code, name } = toErrorResponse(error);
  if (!isHttpErrorStatus(code)) {
    return undefined;
  }
  if (error instanceof ControllerError) {
    return { code, name: error.errorName };
  }
  return { code, name };
}

export { type ErrorStatus, ControllerError, FAILED, REFUSED, errorMessage, errorStatus, need };
