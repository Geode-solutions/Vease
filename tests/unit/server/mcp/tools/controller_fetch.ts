// Third party imports
import { type Mock, vi } from "vitest";

// Local imports
import { MICROSERVICES_TOKEN_ENV } from "@ogw_server/utils/microservices_token";
import { appMode } from "@ogw_shared/app_mode";
import { setAppBaseUrl } from "@ogw_server/utils/server_config";
import { setServerMode } from "@vease_tests/utils/server_mode";

const APP_BASE_URL = "http://localhost:3000";
const INSTANCE_TOKEN = "instance-token";
// The headers of a JSON request to the controller, as the app server of a cloud instance sends them
const SENT_JSON_HEADERS = {
  authorization: `Bearer ${INSTANCE_TOKEN}`,
  "content-type": "application/json",
};

interface ControllerRequest {
  url: string;
  method: string | undefined;
  headers: Record<string, string>;
  body: unknown;
}

const BAD_REQUEST = 400;

function jsonResponse(payload: unknown, { failed = false } = {}): Response {
  if (failed) {
    return Response.json(payload, { status: BAD_REQUEST, statusText: "Bad Request" });
  }
  return Response.json(payload);
}

// Lets the tools run the real callControllerAction, so the routing and stray-param checks are tested
function stubControllerFetch(fetchMock: Mock<typeof fetch>): void {
  setAppBaseUrl(APP_BASE_URL);
  setServerMode(appMode.CLOUD_SERVER);
  vi.stubEnv(MICROSERVICES_TOKEN_ENV, INSTANCE_TOKEN);
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
}

function controllerUrl(route: string): string {
  return `${APP_BASE_URL}/api/controller/${route}`;
}

function requestUrl(url: Parameters<typeof fetch>[0]): string {
  if (url instanceof Request) {
    return url.url;
  }
  return url.toString();
}

function parseBody(body: RequestInit["body"]): unknown {
  if (typeof body === "string") {
    return JSON.parse(body);
  }
  return body;
}

// The single request sent, with its JSON body parsed so key order and undefined keys don't matter
function sentRequest(fetchMock: Mock<typeof fetch>): ControllerRequest {
  const [call] = fetchMock.mock.calls;
  if (call === undefined) {
    throw new Error("No controller request was sent");
  }
  const [url, init] = call;
  return {
    url: requestUrl(url),
    method: init?.method,
    headers: Object.fromEntries(new Headers(init?.headers)),
    body: parseBody(init?.body),
  };
}

export { SENT_JSON_HEADERS, controllerUrl, jsonResponse, sentRequest, stubControllerFetch };
