// Third party imports
import Ajv from "ajv";
import { expect } from "vitest";

// Local imports
import { isRoute, responseSchema, schemaAt } from "@vease_tests/utils/route_schemas";
import { api } from "~~/vease_schemas.json" with { type: "json" };

const DATA_ID_LENGTH = 32;
const GEODE_ID_LENGTH = 36;

// A data id as the back makes them (32 characters), readable in test failures
function fakeDataId(label: string): string {
  return label.padEnd(DATA_ID_LENGTH, "0");
}

// A geode id of a model component as the back makes them (36 characters), readable in test failures
function fakeGeodeId(label: string): string {
  return label.padEnd(GEODE_ID_LENGTH, "0");
}

// The errors checkResponse finds in a browser command output that its controller route returns as its response, empty when it matches
function routeResponseErrors(route: string, output: unknown): string {
  const schema = schemaAt(api.controller, route.split("/"));
  if (!isRoute(schema)) {
    throw new Error(`No controller route ${route} in vease_schemas.json`);
  }
  // A default Ajv, as checkResponse in OpenGeodeWeb-Front server/utils/typed_handler.ts
  const ajv = new Ajv();
  if (ajv.validate(responseSchema(schema), { statusCode: 200, response: output })) {
    return "";
  }
  return ajv.errorsText();
}

// Checks a browser command output against the response schema of the controller route that dispatches the command
function expectRouteResponse(route: string, output: unknown): void {
  expect(routeResponseErrors(route, output), `${route} response`).toBe("");
}

export { expectRouteResponse, fakeDataId, fakeGeodeId };
