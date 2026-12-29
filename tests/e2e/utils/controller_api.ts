// Third party imports
import { type Page, expect } from "@playwright/test";

// Local imports
import { instanceHeaders } from "./instance_token";

const HTTP_OK = 200;
const UNAUTHORIZED = 401;

interface ControllerResponse<Body> {
  statusCode: number;
  response: Body;
}

interface DataSummary {
  id: string;
  name: string;
}

interface AttributeSummary {
  target: string;
  location: string;
  name: string;
}

function controllerUrl(baseUrl: string, route: string): string {
  return `${baseUrl}/api/controller/${route}`;
}

function isControllerResponse<Body>(value: unknown): value is ControllerResponse<Body> {
  return (
    typeof value === "object" &&
    value !== null &&
    "statusCode" in value &&
    typeof value.statusCode === "number" &&
    "response" in value
  );
}

/* Node's fetch, not window.request: Playwright writes the request headers into its transport errors,
   and the instance token of a cloud app would then reach the public CI output */
async function controllerGet(window: Page, url: string): Promise<Response> {
  const response = await fetch(url, { headers: instanceHeaders(window) });
  return response;
}

async function controllerPost(
  window: Page,
  url: string,
  body: FormData | Record<string, unknown>,
): Promise<Response> {
  if (body instanceof FormData) {
    const upload = await fetch(url, { method: "POST", headers: instanceHeaders(window), body });
    return upload;
  }
  const response = await fetch(url, {
    method: "POST",
    headers: { ...instanceHeaders(window), "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return response;
}

// A cloud instance is open to the internet: it refuses the requests without its token.
// The app servers of the other modes require none
async function expectTokenRequired(mode: string, url: string): Promise<void> {
  if (mode !== "CLOUD") {
    return;
  }
  const withoutToken = await fetch(url);

  expect(withoutToken.status, "A request without the instance token").toBe(UNAUTHORIZED);

  const withWrongToken = await fetch(url, { headers: { Authorization: "Bearer wrong-token" } });

  expect(withWrongToken.status, "A request with a wrong instance token").toBe(UNAUTHORIZED);
}

async function expectOk<Body>(response: Response): Promise<ControllerResponse<Body>> {
  expect(response.status).toBe(HTTP_OK);

  const body: unknown = await response.json();
  if (!isControllerResponse<Body>(body)) {
    throw new Error("The controller answered with an unexpected body");
  }

  expect(body.statusCode).toBe(HTTP_OK);

  return body;
}

function findPolygonAttribute(
  attributes: AttributeSummary[],
  attributeName: string,
): AttributeSummary {
  const attribute = attributes.find(
    ({ target, name }) => target === "polygons" && name === attributeName,
  );
  if (attribute === undefined) {
    throw new Error(`Attribute ${attributeName} not found`);
  }
  return attribute;
}

export {
  controllerGet,
  controllerPost,
  controllerUrl,
  expectOk,
  expectTokenRequired,
  findPolygonAttribute,
};
export type { AttributeSummary, ControllerResponse, DataSummary };
