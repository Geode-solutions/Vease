// Local imports
import { getAppBaseUrl } from "@ogw_server/utils/server_config";
import { microservicesAuthHeaders } from "@ogw_server/utils/microservices_token";

interface CallControllerApiOptions {
  method?: string;
  headers?: HeadersInit;
  body?: BodyInit;
  errorPrefix: string;
  // What the model should do when the connection drops before the answer
  afterLostConnection?: string;
}

// oxlint-disable-next-line eslint/id-length
type CallControllerApiResult = { ok: true; payload: unknown } | { ok: false; message: string };

function extractErrorMessage(value: unknown): string | undefined {
  if (typeof value !== "object" || value === null) {
    return undefined;
  }

  // ErrorResponse body sent by the typed routes
  if ("description" in value && typeof value.description === "string") {
    return value.description;
  }

  // The reason of a raw h3 error, before its status name
  if ("message" in value && typeof value.message === "string" && value.message !== "") {
    return value.message;
  }

  if ("statusMessage" in value && typeof value.statusMessage === "string") {
    return value.statusMessage;
  }

  if ("data" in value) {
    return extractErrorMessage(value.data);
  }

  return undefined;
}

// Codes of a request that never reached Vease: nothing was done
const UNREACHED_CODES = new Set(["ECONNREFUSED", "ENOTFOUND", "EAI_AGAIN"]);
const CHECK_BEFORE_RETRY = "check the current state before retrying";

function errorCause(error: unknown): unknown {
  if (typeof error === "object" && error !== null && "cause" in error) {
    return error.cause;
  }
  return undefined;
}

function errorCode(error: unknown): string | undefined {
  if (typeof error === "object" && error !== null && "code" in error) {
    return String(error.code);
  }
  return undefined;
}

// Node's fetch throws "fetch failed" and keeps the reason, e.g. a timeout, in the cause
function networkFailure(error: unknown, errorPrefix: string, afterLostConnection: string): string {
  const cause = errorCause(error);
  const reasons = [extractErrorMessage(error), extractErrorMessage(cause)].filter(
    (reason) => reason !== undefined,
  );
  const detail = reasons.join(": ") || "Unknown error";
  const code = errorCode(cause) ?? errorCode(error);
  if (code !== undefined && UNREACHED_CODES.has(code)) {
    return `${errorPrefix}: could not reach Vease (${detail}); open Vease, then retry`;
  }
  return (
    `${errorPrefix}: lost the connection to Vease (${detail}). ` +
    `The request may still complete in Vease: ${afterLostConnection}`
  );
}

// The app server of a cloud instance requires the instance token. The headers of the caller win
function withAuthHeaders(headers?: HeadersInit): Headers {
  const requestHeaders = new Headers(microservicesAuthHeaders());
  for (const [name, value] of new Headers(headers)) {
    requestHeaders.set(name, value);
  }
  return requestHeaders;
}

async function callControllerApi(
  path: string,
  {
    method = "POST",
    headers,
    body,
    errorPrefix,
    afterLostConnection = CHECK_BEFORE_RETRY,
  }: CallControllerApiOptions,
): Promise<CallControllerApiResult> {
  try {
    const appBaseUrl = getAppBaseUrl();
    // oxlint-disable-next-line unicorn/no-invalid-fetch-options
    const response = await fetch(`${appBaseUrl}${path}`, {
      method,
      headers: withAuthHeaders(headers),
      body,
    });

    if (!response.ok) {
      const errorPayload: unknown = await response.json().catch(() => ({}));
      const message = extractErrorMessage(errorPayload) ?? response.statusText ?? "Unknown error";
      // oxlint-disable-next-line eslint/id-length
      return { ok: false, message: `${errorPrefix}: ${message}` };
    }

    const payload: unknown = await response.json().catch(() => undefined);
    // oxlint-disable-next-line eslint/id-length
    return { ok: true, payload };
  } catch (error) {
    // oxlint-disable-next-line eslint/id-length
    return { ok: false, message: networkFailure(error, errorPrefix, afterLostConnection) };
  }
}

interface ControllerActionOptions {
  // Params the action's route takes
  accepted: readonly string[];
  // Ends the error naming the params given but not accepted, e.g. "to rename"
  context: string;
  errorPrefix: string;
}

// The route schema rejects a stray param without naming it, so name it here for the model
async function callControllerAction(
  path: string,
  params: Record<string, unknown>,
  { accepted, context, errorPrefix }: ControllerActionOptions,
): Promise<CallControllerApiResult> {
  const stray = Object.keys(params).filter(
    (key) => params[key] !== undefined && !accepted.includes(key),
  );
  if (stray.length > 0) {
    // oxlint-disable-next-line eslint/id-length
    return { ok: false, message: `${errorPrefix}: ${stray.join(", ")} cannot be given ${context}` };
  }
  const result = await callControllerApi(path, {
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params),
    errorPrefix,
  });
  return result;
}

export { callControllerAction, callControllerApi };
