// Node imports
import fs from "node:fs/promises";

// Third party imports
import { type Mock, vi } from "vitest";

// Local imports
import { setAppBaseUrl } from "@ogw_server/utils/server_config";

const APP_BASE_URL = "http://localhost:3000";

interface ControllerRequest {
  url: string;
  method: string | undefined;
  headers: HeadersInit | undefined;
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
    headers: init?.headers,
    body: parseBody(init?.body),
  };
}

function hasFilePath(value: unknown): value is { filePath: string } {
  return (
    typeof value === "object" &&
    value !== null &&
    "filePath" in value &&
    typeof value.filePath === "string"
  );
}

// The file path of the export request sent to the controller
function exportedPath(body: unknown): string {
  if (!hasFilePath(body)) {
    throw new Error("The export request has no filePath");
  }
  return body.filePath;
}

// Stands for the controller, which writes the exported file at the requested path
function writesTheExport(fetchMock: Mock<typeof fetch>, content: string): void {
  fetchMock.mockImplementation(async (_url, init) => {
    const filePath = exportedPath(JSON.parse(typeof init?.body === "string" ? init.body : "{}"));
    await fs.writeFile(filePath, content);
    return jsonResponse({ statusCode: 200, response: { filePath } });
  });
}

export {
  controllerUrl,
  exportedPath,
  jsonResponse,
  sentRequest,
  stubControllerFetch,
  writesTheExport,
};
