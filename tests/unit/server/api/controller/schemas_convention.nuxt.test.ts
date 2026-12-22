// Third party imports
import { describe, expect, test, vi } from "vitest";

// Local imports
import {
  collectRoutes,
  miscasedProperties,
  schemaAt,
  uncompilableRoutes,
  undescribedProperties,
  undescribedRoutes,
  untypedResponseSchemas,
} from "@vease_tests/utils/route_schemas";
import { sourceRoutes, unsyncedRoutes } from "@vease_tests/utils/route_sources";
import { api } from "~~/vease_schemas.json" with { type: "json" };

vi.setConfig({ testTimeout: 10_000 });

const { controller } = api;
const routes = collectRoutes(controller);

// The generated docs are the only API reference AI agents and script authors read
describe("the controller route schemas", () => {
  test("are found in vease_schemas.json", () => {
    expect(routes).not.toHaveLength(0);
  });

  test("are generated from the source schema files", () => {
    expect(unsyncedRoutes(sourceRoutes(), routes)).toStrictEqual([]);
  });

  test("are out of sync when a source response changes without npm run json", () => {
    const sources = sourceRoutes();
    for (const { schema } of sources) {
      schema.response = { type: "object", description: "Changed" };
    }

    expect(unsyncedRoutes(sources, routes)).toContain(
      "api/controller/version/response/description: differs from controller/schemas/version.json",
    );
  });

  test("describe what every route does", () => {
    expect(undescribedRoutes(routes)).toStrictEqual([]);
  });

  test("describe every request and response property", () => {
    expect(undescribedProperties(routes)).toStrictEqual([]);
  });

  test("name every request and response property in camelCase", () => {
    expect(miscasedProperties(routes)).toStrictEqual([]);
  });

  test("type every response schema", () => {
    expect(untypedResponseSchemas(routes)).toStrictEqual([]);
  });

  test("compile under the request validation and the response check", () => {
    expect(uncompilableRoutes(routes)).toStrictEqual([]);
  });

  test("document the multipart file field of data/load", () => {
    const load = schemaAt(controller, ["data", "load"]);

    expect(load).toHaveProperty("properties.file");
    expect(load).toHaveProperty("required", expect.arrayContaining(["file"]));
  });

  test("group the routes only the Vease browser calls under internal", () => {
    expect({
      commands: schemaAt(controller, ["commands"]) !== undefined,
      files: schemaAt(controller, ["files"]) !== undefined,
      internalCommands: schemaAt(controller, ["internal", "commands"]) !== undefined,
      internalFiles: schemaAt(controller, ["internal", "files"]) !== undefined,
    }).toStrictEqual({
      commands: false,
      files: false,
      internalCommands: true,
      internalFiles: true,
    });
  });
});
