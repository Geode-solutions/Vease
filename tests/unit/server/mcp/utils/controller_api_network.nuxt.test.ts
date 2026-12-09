import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { callControllerApi } from "@vease_server/mcp/utils/controller_api";
import { errResult } from "@vease_tests/utils/server_utils";
import { getAppBaseUrl } from "@ogw_server/utils/server_config";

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
    vi.mocked(getAppBaseUrl).mockReturnValue("http://localhost:3000");
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  test("reports a network failure's message through the error prefix", async () => {
    fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));

    const result = await callControllerApi("/api/controller/data/load", {
      errorPrefix: "Error loading file",
    });

    expect(result).toStrictEqual(
      errResult(
        "Error loading file: lost the connection to Vease (Failed to fetch). " +
          "The request may still complete in Vease: check the current state before retrying",
      ),
    );
  });

  test("keeps the cause of a dropped request and the caller's advice", async () => {
    const timeout = Object.assign(new Error("Headers Timeout Error"), {
      code: "UND_ERR_HEADERS_TIMEOUT",
    });
    fetchMock.mockRejectedValue(new TypeError("fetch failed", { cause: timeout }));

    const result = await callControllerApi("/api/controller/data/load", {
      errorPrefix: "Error loading file",
      afterLostConnection: "read vease://data first",
    });

    expect(result).toStrictEqual(
      errResult(
        "Error loading file: lost the connection to Vease (fetch failed: Headers Timeout Error). " +
          "The request may still complete in Vease: read vease://data first",
      ),
    );
  });

  test("says nothing was done when Vease could not be reached", async () => {
    const refused = Object.assign(new Error("connect ECONNREFUSED 127.0.0.1:3000"), {
      code: "ECONNREFUSED",
    });
    fetchMock.mockRejectedValue(new TypeError("fetch failed", { cause: refused }));

    const result = await callControllerApi("/api/controller/view/reset", {
      errorPrefix: "Error setting view",
    });

    expect(result).toStrictEqual(
      errResult(
        "Error setting view: could not reach Vease " +
          "(fetch failed: connect ECONNREFUSED 127.0.0.1:3000); open Vease, then retry",
      ),
    );
  });

  test("falls back to a generic message when the thrown value has none", async () => {
    fetchMock.mockRejectedValue("a plain string, not an Error");

    const result = await callControllerApi("/api/controller/data/load", {
      errorPrefix: "Error loading file",
    });

    expect(result).toStrictEqual(
      errResult(
        "Error loading file: lost the connection to Vease (Unknown error). " +
          "The request may still complete in Vease: check the current state before retrying",
      ),
    );
  });

  test("extracts a message from a thrown error object with a message field", async () => {
    fetchMock.mockRejectedValue({ message: "socket hang up" });

    const result = await callControllerApi("/api/controller/data/load", {
      errorPrefix: "Error loading file",
    });

    expect(result).toStrictEqual(
      errResult(
        "Error loading file: lost the connection to Vease (socket hang up). " +
          "The request may still complete in Vease: check the current state before retrying",
      ),
    );
  });
});
