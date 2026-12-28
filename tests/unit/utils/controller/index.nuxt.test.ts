import { COMMAND_TIMEOUT_MS, commandMessage } from "@vease_tests/utils/controller_client_harness";
import { HEADERS_BY_MODE, startInstance } from "@vease_tests/utils/instance_token_modes";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { controllerHandlers, handleCommandMessage } from "@vease/utils/controller/index";
import { createError, getRequestHeader, readBody } from "h3";
import { ControllerError } from "@vease/utils/controller/errors";
import { appServerUrl } from "@vease/utils/app_server_url";
import { fetchErrorOf } from "@vease_tests/utils/fetch_error";
import { registerEndpoint } from "@nuxt/test-utils/runtime";
import { setupActivePinia } from "@vease_tests/utils";

vi.setConfig({ testTimeout: 10_000 });

// RegisterEndpoint only serves relative URLs: the reply keeps its route, the stream gets the cloud app server
vi.mock(import("@vease/utils/app_server_url"), async (importOriginal) => ({
  ...(await importOriginal()),
  appServerUrl: vi.fn<(route: string) => string>(),
}));

const BROWSER_NOW = 1_000_000;
const BAD_REQUEST = 400;
const NOT_FOUND = 404;

describe("controller client", () => {
  let failNextReply = false;
  const replyMock = vi.fn<(body: unknown) => void>();
  const replyAuthorization = vi.fn<(header: string | undefined) => void>();

  registerEndpoint("/api/controller/internal/commands/reply", {
    method: "POST",
    handler: async (event) => {
      if (failNextReply) {
        failNextReply = false;
        throw createError({ statusCode: 500 });
      }
      replyAuthorization(getRequestHeader(event, "authorization"));
      replyMock(await readBody(event));
      return {};
    },
  });

  beforeEach(() => {
    replyMock.mockReset();
    replyAuthorization.mockReset();
    setupActivePinia();
    failNextReply = false;
    vi.mocked(appServerUrl).mockImplementation((route) => route);
  });

  afterEach(() => {
    vi.useRealTimers();
    for (const name of Object.keys(controllerHandlers)) {
      Reflect.deleteProperty(controllerHandlers, name);
    }
  });

  test("replies with the handler result", async () => {
    controllerHandlers.fake = vi.fn<() => Promise<unknown>>().mockResolvedValue({ id: "x" });
    handleCommandMessage(commandMessage("r1", "fake"));
    await vi.waitFor(() => {
      expect(replyMock).toHaveBeenCalledWith(expect.anything());
    });

    expect(replyMock).toHaveBeenCalledWith({
      requestId: "r1",
      // oxlint-disable-next-line eslint/id-length -- `ok` is the reply field shared with the server
      ok: true,
      result: { id: "x" },
    });
    expect(appServerUrl).toHaveBeenCalledWith("/api/controller/internal/commands/reply");
  });

  test.each(HEADERS_BY_MODE)(
    "replies with the headers $headers in $mode mode",
    async ({ mode, headers }) => {
      startInstance(mode);
      controllerHandlers.fake = vi.fn<() => Promise<unknown>>().mockResolvedValue("a");
      handleCommandMessage(commandMessage("r1", "fake"));
      await vi.waitFor(() => {
        expect(replyMock).toHaveBeenCalledWith(expect.anything());
      });

      expect(replyAuthorization.mock.calls).toStrictEqual([[headers.Authorization]]);
    },
  );

  test("replies with the error message when the handler throws", async () => {
    controllerHandlers.fake = vi.fn<() => Promise<unknown>>().mockRejectedValue(new Error("boom"));
    handleCommandMessage(commandMessage("r1", "fake"));
    await vi.waitFor(() => {
      expect(replyMock).toHaveBeenCalledWith(expect.anything());
    });

    expect(replyMock).toHaveBeenCalledWith({
      requestId: "r1",
      // oxlint-disable-next-line eslint/id-length -- `ok` is the reply field shared with the server
      ok: false,
      error: "boom",
    });
  });

  test("replies with the Python message of a viewer error, without its code", async () => {
    controllerHandlers.fake = vi.fn<() => Promise<unknown>>().mockRejectedValue({
      code: -32_603,
      message: "Exception raised",
      data: { exception: "ValueError('No BRep object found')" },
    });
    handleCommandMessage(commandMessage("r1", "fake"));
    await vi.waitFor(() => {
      expect(replyMock).toHaveBeenCalledWith(expect.anything());
    });

    expect(replyMock.mock.calls).toStrictEqual([
      // oxlint-disable-next-line eslint/id-length -- `ok` is the reply field shared with the server
      [{ requestId: "r1", ok: false, error: "No BRep object found" }],
    ]);
  });

  test.each([
    {
      title: "with a status",
      error: new ControllerError("No mesh", { code: NOT_FOUND, name: "Not Found" }),
      status: { code: NOT_FOUND, name: "Not Found" },
    },
    {
      title: "refusing the command",
      error: new ControllerError("No mesh"),
      status: { code: BAD_REQUEST, name: "Bad Request" },
    },
  ])("replies with the status of a ControllerError $title", async ({ error, status }) => {
    controllerHandlers.fake = vi.fn<() => Promise<unknown>>().mockRejectedValue(error);
    handleCommandMessage(commandMessage("r1", "fake"));
    await vi.waitFor(() => {
      expect(replyMock).toHaveBeenCalledWith(expect.anything());
    });

    expect(replyMock.mock.calls).toStrictEqual([
      // oxlint-disable-next-line eslint/id-length -- `ok` is the reply field shared with the server
      [{ requestId: "r1", ok: false, error: "No mesh", ...status }],
    ]);
  });

  test("replies with the description, code and name of a microservice error", async () => {
    controllerHandlers.fake = vi.fn<() => Promise<unknown>>().mockRejectedValue(
      await fetchErrorOf({
        code: BAD_REQUEST,
        name: "Bad Request",
        description: "points must not be empty",
      }),
    );
    handleCommandMessage(commandMessage("r1", "fake"));
    await vi.waitFor(() => {
      expect(replyMock).toHaveBeenCalledWith(expect.anything());
    });

    expect(replyMock).toHaveBeenCalledWith({
      requestId: "r1",
      // oxlint-disable-next-line eslint/id-length -- `ok` is the reply field shared with the server
      ok: false,
      error: "points must not be empty",
      code: BAD_REQUEST,
      name: "Bad Request",
    });
  });

  test("skips a command whose deadline passed before it started", async () => {
    const handler = vi.fn<() => Promise<unknown>>().mockResolvedValue("a");
    controllerHandlers.fake = handler;
    handleCommandMessage(commandMessage("r1", "fake", -1));
    await vi.waitFor(() => {
      expect(replyMock).toHaveBeenCalledWith(expect.anything());
    });

    expect(handler).not.toHaveBeenCalled();
    expect(replyMock).toHaveBeenCalledWith({
      requestId: "r1",
      // oxlint-disable-next-line eslint/id-length -- `ok` is the reply field shared with the server
      ok: false,
      error: 'The "fake" command expired before Vease could run it',
    });
  });

  test("passes the handler a deadline on the browser clock", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(BROWSER_NOW);
    const handler = vi.fn<(params: unknown, context?: unknown) => Promise<unknown>>();
    handler.mockResolvedValue("a");
    controllerHandlers.fake = handler;
    handleCommandMessage(commandMessage("r1", "fake"));
    await vi.waitFor(() => {
      expect(replyMock).toHaveBeenCalledWith(expect.anything());
    });

    expect(handler).toHaveBeenCalledWith({}, { deadline: BROWSER_NOW + COMMAND_TIMEOUT_MS });
  });

  test("replies with an error for an unknown command", async () => {
    handleCommandMessage(commandMessage("r1", "nope"));
    await vi.waitFor(() => {
      expect(replyMock).toHaveBeenCalledWith(expect.anything());
    });

    expect(replyMock).toHaveBeenCalledWith({
      requestId: "r1",
      // oxlint-disable-next-line eslint/id-length -- `ok` is the reply field shared with the server
      ok: false,
      error: 'Unknown controller command "nope"',
    });
  });
});
