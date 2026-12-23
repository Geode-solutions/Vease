// `ok` is the reply field shared with the browser; it appears in most assertions
// oxlint-disable eslint/id-length
import {
  COMMAND_TIMEOUT_MS,
  LONG_COMMAND_TIMEOUT_MS,
  SUBSCRIBER_WAIT_MS,
  dispatchCommand,
  resetCommandBus,
  resolveReply,
  subscribeCommands,
} from "@vease_server/utils/command_bus";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { createSink, pushedCommand, pushedRequestId } from "@vease_tests/utils/command_bus_harness";
import { rejectionOf } from "@vease_tests/utils/promise_harness";

vi.setConfig({ testTimeout: 10_000 });

const BAD_REQUEST = 400;
const SERVICE_UNAVAILABLE = 503;

describe("command bus", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    resetCommandBus();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  test("pushes the command to the subscriber and resolves with its reply", async () => {
    const push = createSink();
    subscribeCommands({ push });

    const promise = dispatchCommand("set-style", { a: 1 });
    const { requestId, ...command } = pushedCommand(push);

    expect(requestId).toStrictEqual(expect.any(String));
    expect(command).toStrictEqual({
      command: "set-style",
      params: { a: 1 },
      timeout: COMMAND_TIMEOUT_MS,
    });

    resolveReply({ requestId, ok: true, result: { done: true } });

    await expect(promise).resolves.toStrictEqual({ done: true });
  });

  test("rejects with the browser error message", async () => {
    const push = createSink();
    subscribeCommands({ push });

    const promise = dispatchCommand("set-style", {});
    resolveReply({ requestId: pushedRequestId(push), ok: false, error: "attribute not found" });

    const error = await rejectionOf(promise);

    expect(error).toHaveProperty("message", "attribute not found");
    // The route answers 500 to an error without a status
    expect(error).not.toHaveProperty("statusCode");
  });

  test("rejects with the status of the browser error", async () => {
    const push = createSink();
    subscribeCommands({ push });

    const promise = dispatchCommand("create-data", {});
    resolveReply({
      requestId: pushedRequestId(push),
      ok: false,
      error: "points must not be empty",
      code: BAD_REQUEST,
      name: "Bad Request",
    });

    await expect(rejectionOf(promise)).resolves.toMatchObject({
      statusCode: BAD_REQUEST,
      statusMessage: "Bad Request",
      message: "points must not be empty",
    });
  });

  test("throws a 503 when no browser subscribes in time", async () => {
    const outcome = rejectionOf(dispatchCommand("set-style", {}));

    await vi.advanceTimersByTimeAsync(SUBSCRIBER_WAIT_MS);

    const error = await outcome;

    expect(error).toMatchObject({ statusCode: SERVICE_UNAVAILABLE });
    expect(error).toHaveProperty("message", expect.stringContaining("Vease is not ready"));
  });

  test("waits for a browser that subscribes while Vease opens", async () => {
    const promise = dispatchCommand("set-style", { a: 1 });
    await vi.advanceTimersByTimeAsync(SUBSCRIBER_WAIT_MS / 2);
    const push = createSink();
    subscribeCommands({ push });
    await vi.advanceTimersByTimeAsync(0);

    resolveReply({ requestId: pushedRequestId(push), ok: true, result: "done" });

    await expect(promise).resolves.toBe("done");
  });

  test("times out", async () => {
    subscribeCommands({ push: createSink() });

    const promise = dispatchCommand("set-style", {});
    await Promise.all([
      expect(promise).rejects.toThrow("in time: it may still be running"),
      vi.advanceTimersByTimeAsync(COMMAND_TIMEOUT_MS),
    ]);
  });

  test("honors a custom timeout", async () => {
    const push = createSink();
    subscribeCommands({ push });

    const promise = dispatchCommand("export", {}, { timeout: LONG_COMMAND_TIMEOUT_MS });

    expect(pushedCommand(push).timeout).toBe(LONG_COMMAND_TIMEOUT_MS);

    await Promise.all([
      expect(promise).rejects.toThrow("in time"),
      (async (): Promise<void> => {
        await vi.advanceTimersByTimeAsync(COMMAND_TIMEOUT_MS);

        expect(vi.getTimerCount()).toBe(1);

        await vi.advanceTimersByTimeAsync(LONG_COMMAND_TIMEOUT_MS - COMMAND_TIMEOUT_MS);
      })(),
    ]);
  });

  test("rejects pending requests when the subscriber disconnects, as possibly applied", async () => {
    const unsubscribe = subscribeCommands({ push: createSink() });

    const promise = dispatchCommand("set-style", {});
    unsubscribe();

    await expect(promise).rejects.toThrow(
      'Lost the connection to Vease while it ran the "set-style" command: it may have been applied',
    );
    await expect(promise).rejects.not.toMatchObject({ statusCode: SERVICE_UNAVAILABLE });
  });

  test("rejects when the subscriber fails to push the command", async () => {
    const failure = new Error("stream closed");
    subscribeCommands({
      push: () => {
        throw failure;
      },
    });

    await expect(dispatchCommand("set-style", {})).rejects.toBe(failure);
    expect(vi.getTimerCount()).toBe(0);

    subscribeCommands({
      push: vi.fn<(message: string) => Promise<void>>().mockRejectedValue(failure),
    });

    await expect(dispatchCommand("set-style", {})).rejects.toBe(failure);
    expect(vi.getTimerCount()).toBe(0);
  });

  test("routes new commands to the latest subscriber", async () => {
    const pushA = createSink();
    const pushB = createSink();
    const unsubscribeA = subscribeCommands({ push: pushA });
    subscribeCommands({ push: pushB });

    const promise = dispatchCommand("set-style", {});

    expect(pushA).not.toHaveBeenCalled();
    expect(pushedCommand(pushB).command).toBe("set-style");

    unsubscribeA();
    resolveReply({ requestId: pushedRequestId(pushB), ok: true, result: 1 });

    await expect(promise).resolves.toBe(1);
  });

  test("falls back to the previous subscriber when the latest one closes", async () => {
    const pushA = createSink();
    const pushB = createSink();
    subscribeCommands({ push: pushA });
    const unsubscribeB = subscribeCommands({ push: pushB });

    unsubscribeB();
    const promise = dispatchCommand("set-style", {});

    expect(pushB).not.toHaveBeenCalled();

    resolveReply({ requestId: pushedRequestId(pushA), ok: true, result: 1 });

    await expect(promise).resolves.toBe(1);
  });

  test("rejects at once only the requests pushed to the closed subscriber", async () => {
    const pushA = createSink();
    const pushB = createSink();
    subscribeCommands({ push: pushA });
    const onA = dispatchCommand("set-style", {});
    const unsubscribeB = subscribeCommands({ push: pushB });
    const onB = dispatchCommand("set-view", {});

    unsubscribeB();

    await expect(onB).rejects.toThrow("Lost the connection to Vease");

    resolveReply({ requestId: pushedRequestId(pushA), ok: true, result: "a" });

    await expect(onA).resolves.toBe("a");
  });

  test("is not ready once every subscriber closed, and ignores a second unsubscribe", async () => {
    const unsubscribeA = subscribeCommands({ push: createSink() });
    const unsubscribeB = subscribeCommands({ push: createSink() });

    unsubscribeB();
    unsubscribeB();
    unsubscribeA();

    const outcome = rejectionOf(dispatchCommand("set-style", {}));
    await vi.advanceTimersByTimeAsync(SUBSCRIBER_WAIT_MS);

    await expect(outcome).resolves.toMatchObject({ statusCode: SERVICE_UNAVAILABLE });
  });

  test("ignores late and unknown replies", async () => {
    const push = createSink();
    subscribeCommands({ push });

    expect(() => {
      resolveReply({ requestId: "unknown", ok: true, result: undefined });
    }).not.toThrow();

    const promise = dispatchCommand("set-style", {});
    await Promise.all([
      expect(promise).rejects.toThrow("in time"),
      vi.advanceTimersByTimeAsync(COMMAND_TIMEOUT_MS),
    ]);

    expect(() => {
      resolveReply({ requestId: pushedRequestId(push), ok: true, result: undefined });
    }).not.toThrow();
  });
});
