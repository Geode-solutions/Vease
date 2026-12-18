// Third party imports
import { type Page, expect } from "@playwright/test";

const HTTP_OK = 200;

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

async function expectOk<Body>(
  response: Awaited<ReturnType<Page["request"]["get"]>>,
): Promise<ControllerResponse<Body>> {
  expect(response.status()).toBe(HTTP_OK);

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

export { controllerUrl, expectOk, findPolygonAttribute };
export type { AttributeSummary, ControllerResponse, DataSummary };
