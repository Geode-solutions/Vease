import { describe, expect, test, vi } from "vitest";
import { createMockEvent } from "@vease_tests/utils/server_utils";
import handler from "@vease_server/api/controller/version.get";
import package_json from "~~/package.json" with { type: "json" };

vi.setConfig({ testTimeout: 10_000 });

describe("the GET /api/controller/version endpoint", () => {
  test("gives the version Vease was built with", async () => {
    const result = await handler(
      createMockEvent({ method: "GET", url: "/api/controller/version" }),
    );

    expect(result).toStrictEqual({
      statusCode: 200,
      response: { version: package_json.version },
    });
  });
});
