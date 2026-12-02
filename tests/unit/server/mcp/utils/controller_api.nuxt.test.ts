// oxlint-disable max-lines
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { callControllerAction, callControllerApi } from "@vease_server/mcp/utils/controller_api";
import { errResult, okResult } from "@vease_tests/utils/server_utils";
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
function fakeFetchResponse(options: {
  ok: boolean;
  statusText?: string;
  json: () => Promise<unknown>;
}): Response {
  // oxlint-disable-next-line no-unsafe-type-assertion -- mock only implements the `ok`/`statusText`/`json` members callControllerApi reads, not the full Response shape
  return options as unknown as Response;
}

describe("callControllerApi()", () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    vi.mocked(getAppBaseUrl).mockReturnValue("http://localhost:3000");
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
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
      headers: undefined,
      body: undefined,
    });
    expect(result).toStrictEqual(okResult({ id: "item-1" }));
  });

  test("passes through a custom method, headers and body", async () => {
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
      headers: { "Content-Type": "application/json" },
      body: "raw-body",
    });
  });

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

describe("callControllerAction()", () => {
  const fetchMock = vi.fn<typeof fetch>();
  const options = {
    accepted: ["id", "name"],
    context: "to rename",
    errorPrefix: "Error managing data",
  };

  beforeEach(() => {
    fetchMock.mockReset();
    vi.mocked(getAppBaseUrl).mockReturnValue("http://localhost:3000");
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  test("posts the accepted params as a JSON body", async () => {
    fetchMock.mockResolvedValue(
      fakeFetchResponse({
        ok: true,
        json: async () => {
          await Promise.resolve();
          return { statusCode: 200, response: { id: "item-1" } };
        },
      }),
    );

    const result = await callControllerAction(
      "/api/controller/data/rename",
      { id: "item-1", name: "renamed" },
      options,
    );

    expect(fetchMock).toHaveBeenCalledWith("http://localhost:3000/api/controller/data/rename", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: "item-1", name: "renamed" }),
    });
    expect(result).toStrictEqual(okResult({ statusCode: 200, response: { id: "item-1" } }));
  });

  test("ignores the params left undefined", async () => {
    fetchMock.mockResolvedValue(
      fakeFetchResponse({
        ok: true,
        json: async () => {
          await Promise.resolve();
          return {};
        },
      }),
    );

    await callControllerAction(
      "/api/controller/data/rename",
      { id: "item-1", name: "renamed", points: undefined },
      options,
    );

    expect(fetchMock).toHaveBeenCalledWith(
      "http://localhost:3000/api/controller/data/rename",
      expect.objectContaining({ body: JSON.stringify({ id: "item-1", name: "renamed" }) }),
    );
  });

  test("names every stray param without calling the controller", async () => {
    const result = await callControllerAction(
      "/api/controller/data/rename",
      { id: "item-1", name: "renamed", points: [], closed: false },
      options,
    );

    expect(result).toStrictEqual(
      errResult("Error managing data: points, closed cannot be given to rename"),
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test("rejects any param when none is accepted", async () => {
    const result = await callControllerAction(
      "/api/controller/view/reset",
      { name: "top" },
      { accepted: [], context: "to reset", errorPrefix: "Error setting view" },
    );

    expect(result).toStrictEqual(errResult("Error setting view: name cannot be given to reset"));
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test("reports the route error through the error prefix", async () => {
    fetchMock.mockResolvedValue(
      fakeFetchResponse({
        ok: false,
        statusText: "Bad Request",
        json: async () => {
          await Promise.resolve();
          return { name: "Bad Request", description: "data must have id" };
        },
      }),
    );

    const result = await callControllerAction(
      "/api/controller/data/rename",
      { name: "renamed" },
      options,
    );

    expect(result).toStrictEqual(errResult("Error managing data: data must have id"));
  });
});
