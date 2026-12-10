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

// Same declaration as the app's, which exposes its stores to extensions
declare global {
  var __VEASE_STORES__: Record<string, unknown> | undefined;
}

// The app server is the page origin on desktop and browser, but the session's Cloud Run instance on cloud
async function appServerBaseUrl(window: Page): Promise<string> {
  const baseUrl = await window.evaluate(() => {
    const useAppStore = globalThis.__VEASE_STORES__?.useAppStore;
    if (typeof useAppStore !== "function") {
      return undefined;
    }
    const appStore: unknown = Reflect.apply(useAppStore, undefined, []);
    if (typeof appStore !== "object" || appStore === null || !("base_url" in appStore)) {
      return undefined;
    }
    return typeof appStore.base_url === "string" ? appStore.base_url : undefined;
  });
  if (baseUrl === undefined) {
    throw new Error("The app store is not exposed on the page");
  }
  return baseUrl;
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

export { appServerBaseUrl, controllerUrl, expectOk, findPolygonAttribute };
export type { AttributeSummary, ControllerResponse, DataSummary };
