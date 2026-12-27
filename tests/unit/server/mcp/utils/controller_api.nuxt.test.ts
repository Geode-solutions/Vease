import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { errResult, okResult } from "@vease_tests/utils/server_utils";
import { MICROSERVICES_TOKEN_ENV } from "@ogw_server/utils/microservices_token";
import { appMode } from "@ogw_shared/app_mode";
import { callControllerApi } from "@vease_server/mcp/utils/controller_api";
import { fakeFetchResponse } from "@vease_tests/utils/fetch_response";
import { getAppBaseUrl } from "@ogw_server/utils/server_config";
import { setServerMode } from "@vease_tests/utils/server_mode";

vi.setConfig({ testTimeout: 10_000 });

vi.mock(import("@ogw_server/utils/server_config"), () => ({
  getAppBaseUrl: vi.fn<typeof getAppBaseUrl>(),
}));

// Mirrors the real Fetch API Response shape; "ok" is the platform's own
// 2-letter field name. The shared oxlint config (Geode-solutions/actions)
// Doesn't allow customizing id-length's exceptions list, so every use of
// That field below needs this disabled — there's no code-level fix.
/* oxlint-disable eslint/id-length */

describe("callControllerApi()", () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    setServerMode(appMode.CLOUD_SERVER);
    vi.stubEnv(MICROSERVICES_TOKEN_ENV, "instance-token");
    vi.mocked(getAppBaseUrl).mockReturnValue("http://localhost:3000");
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  test("returns the parsed JSON payload on a successful response", async () => {
    fetchMock.mockResolvedValue(
      fakeFetchResponse({
        ok: true,
        json: async () => {
          await Promise.resolve();
          return { id: "item-1" };
        },
      }),
    );

    const result = await callControllerApi("/api/controller/data/load", {
      errorPrefix: "Error loading file",
    });

    expect(fetchMock).toHaveBeenCalledWith("http://localhost:3000/api/controller/data/load", {
      method: "POST",
      headers: new Headers({ Authorization: "Bearer instance-token" }),
      body: undefined,
    });
    expect(result).toStrictEqual(okResult({ id: "item-1" }));
  });

  test("passes through a custom method, headers and body, with the instance token", async () => {
    fetchMock.mockResolvedValue(
      fakeFetchResponse({
        ok: true,
        json: async () => {
          await Promise.resolve();
          return {};
        },
      }),
    );

    await callControllerApi("/api/controller/viewer/state", {
      method: "GET",
      headers: { "Content-Type": "application/json" },
      body: "raw-body",
      errorPrefix: "Error",
    });

    expect(fetchMock).toHaveBeenCalledWith("http://localhost:3000/api/controller/viewer/state", {
      method: "GET",
      headers: new Headers({
        Authorization: "Bearer instance-token",
        "Content-Type": "application/json",
      }),
      body: "raw-body",
    });
  });

  test.each([appMode.BROWSER, appMode.DESKTOP])(
    "sends only the headers of the caller in %s mode",
    async (mode) => {
      setServerMode(mode);
      fetchMock.mockResolvedValue(Response.json({}));

      await callControllerApi("/api/controller/view/reset", {
        headers: { "Content-Type": "application/json" },
        errorPrefix: "Error",
      });

      expect(fetchMock.mock.lastCall?.[1]?.headers).toStrictEqual(
        new Headers({ "Content-Type": "application/json" }),
      );
    },
  );

  test("extracts a statusMessage from a failed response's error payload", async () => {
    fetchMock.mockResolvedValue(
      fakeFetchResponse({
        ok: false,
        statusText: "Bad Request",
        json: async () => {
          await Promise.resolve();
          return { statusMessage: "Invalid file type" };
        },
      }),
    );

    const result = await callControllerApi("/api/controller/data/load", {
      errorPrefix: "Error loading file",
    });

    expect(result).toStrictEqual(errResult("Error loading file: Invalid file type"));
  });

  test.each([
    { payload: { statusMessage: "Bad Request", message: "reason" }, expected: "Error: reason" },
    { payload: { statusMessage: "Bad Request", message: "" }, expected: "Error: Bad Request" },
  ])("reads $payload as $expected", async ({ payload, expected }) => {
    fetchMock.mockResolvedValue(
      fakeFetchResponse({
        ok: false,
        statusText: "Bad Request",
        json: async () => {
          await Promise.resolve();
          return payload;
        },
      }),
    );

    await expect(callControllerApi("/x", { errorPrefix: "Error" })).resolves.toStrictEqual(
      errResult(expected),
    );
  });

  test("falls back to a nested message, then statusText, then a generic message", async () => {
    fetchMock.mockResolvedValueOnce(
      fakeFetchResponse({
        ok: false,
        statusText: "Bad Request",
        json: async () => {
          await Promise.resolve();
          return { data: { message: "nested" } };
        },
      }),
    );
    const nested = await callControllerApi("/x", { errorPrefix: "Error" });

    expect(nested).toStrictEqual(errResult("Error: nested"));

    fetchMock.mockResolvedValueOnce(
      fakeFetchResponse({
        ok: false,
        statusText: "Bad Request",
        json: async () => {
          await Promise.resolve();
          throw new Error("not json");
        },
      }),
    );
    const fallsBackToStatusText = await callControllerApi("/x", { errorPrefix: "Error" });

    expect(fallsBackToStatusText).toStrictEqual(errResult("Error: Bad Request"));
  });
});
