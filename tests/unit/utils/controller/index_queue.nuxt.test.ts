import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import {
  commandMessage,
  createHeldHandler,
  noop,
} from "@vease_tests/utils/controller_client_harness";
import { controllerHandlers, handleCommandMessage } from "@vease/utils/controller/index";
import { createError, readBody } from "h3";
import { appServerUrl } from "@vease/utils/app_server_url";
import { consola } from "consola";
import { registerEndpoint } from "@nuxt/test-utils/runtime";

vi.setConfig({ testTimeout: 10_000 });

// RegisterEndpoint only serves relative URLs: the reply keeps its route, the stream gets the cloud app server
vi.mock(import("@vease/utils/app_server_url"), async (importOriginal) => ({
  ...(await importOriginal()),
  appServerUrl: vi.fn<(route: string) => string>(),
}));

const heldHandler = createHeldHandler();

describe("controller client", () => {
  let failNextReply = false;
  const replyMock = vi.fn<(body: unknown) => void>();

  registerEndpoint("/api/controller/internal/commands/reply", {
    method: "POST",
    handler: async (event) => {
      if (failNextReply) {
        failNextReply = false;
        throw createError({ statusCode: 500 });
      }
      replyMock(await readBody(event));
      return {};
    },
  });

  beforeEach(() => {
    replyMock.mockReset();
    failNextReply = false;
    vi.mocked(appServerUrl).mockImplementation((route) => route);
  });

  afterEach(() => {
    vi.useRealTimers();
    for (const name of Object.keys(controllerHandlers)) {
      Reflect.deleteProperty(controllerHandlers, name);
    }
  });

  test("executes queued commands sequentially", async () => {
    const handlerA = vi.fn<() => Promise<unknown>>().mockImplementation(heldHandler.hold);
    const handlerB = vi.fn<() => Promise<unknown>>().mockResolvedValue("b");
    controllerHandlers.first = handlerA;
    controllerHandlers.second = handlerB;

    handleCommandMessage(commandMessage("r1", "first"));
    handleCommandMessage(commandMessage("r2", "second"));
    await vi.waitFor(() => {
      expect(handlerA).toHaveBeenCalledWith({}, expect.anything());
    });

    expect(handlerB).not.toHaveBeenCalled();

    heldHandler.release();
    await vi.waitFor(() => {
      expect(replyMock).toHaveBeenCalledTimes(2);
    });

    expect(replyMock.mock.calls.map(([reply]) => reply)).toStrictEqual([
      // oxlint-disable-next-line eslint/id-length -- `ok` is the reply field shared with the server
      { requestId: "r1", ok: true, result: "a" },
      // oxlint-disable-next-line eslint/id-length -- `ok` is the reply field shared with the server
      { requestId: "r2", ok: true, result: "b" },
    ]);
  });

  test("runs await-data beside the queue", async () => {
    const handlerA = vi.fn<() => Promise<unknown>>().mockImplementation(heldHandler.hold);
    const awaitData = vi.fn<() => Promise<unknown>>().mockResolvedValue({ id: "x" });
    controllerHandlers.first = handlerA;
    controllerHandlers["await-data"] = awaitData;

    handleCommandMessage(commandMessage("r1", "first"));
    handleCommandMessage(commandMessage("r2", "await-data"));
    await vi.waitFor(() => {
      expect(replyMock).toHaveBeenCalledWith(expect.anything());
    });

    expect(replyMock).toHaveBeenCalledWith({
      requestId: "r2",
      // oxlint-disable-next-line eslint/id-length -- `ok` is the reply field shared with the server
      ok: true,
      result: { id: "x" },
    });

    heldHandler.release();
    await vi.waitFor(() => {
      expect(replyMock).toHaveBeenCalledTimes(2);
    });
  });

  test("replies with an error for a command named like an Object.prototype member", async () => {
    handleCommandMessage(commandMessage("r1", "toString"));
    await vi.waitFor(() => {
      expect(replyMock).toHaveBeenCalledWith(expect.anything());
    });

    expect(replyMock).toHaveBeenCalledWith({
      requestId: "r1",
      // oxlint-disable-next-line eslint/id-length -- `ok` is the reply field shared with the server
      ok: false,
      error: 'Unknown controller command "toString"',
    });
  });

  test("keeps running queued commands when a reply POST fails", async () => {
    controllerHandlers.first = vi.fn<() => Promise<unknown>>().mockResolvedValue("a");
    controllerHandlers.second = vi.fn<() => Promise<unknown>>().mockResolvedValue("b");
    const errorSpy = vi.spyOn(consola, "error").mockImplementation(noop);
    failNextReply = true;
    handleCommandMessage(commandMessage("r1", "first"));
    handleCommandMessage(commandMessage("r2", "second"));
    await vi.waitFor(() => {
      expect(replyMock).toHaveBeenCalledWith(expect.anything());
    });

    expect(replyMock).toHaveBeenCalledWith({
      requestId: "r2",
      // oxlint-disable-next-line eslint/id-length -- `ok` is the reply field shared with the server
      ok: true,
      result: "b",
    });

    errorSpy.mockRestore();
  });

  test.each(["not json", "null", '{"requestId":1,"command":"x"}'])(
    "ignores a malformed message: %s",
    (rawData) => {
      const errorSpy = vi.spyOn(consola, "error").mockImplementation(noop);
      handleCommandMessage(rawData);

      expect(errorSpy.mock.calls[0]?.[1]).toBe(rawData);
      expect(replyMock).not.toHaveBeenCalled();

      errorSpy.mockRestore();
    },
  );
});
