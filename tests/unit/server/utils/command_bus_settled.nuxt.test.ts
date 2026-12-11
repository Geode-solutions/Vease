import {
  COMMAND_TIMEOUT_MS,
  LATE_REPLY_WAIT_MS,
  SUBSCRIBER_WAIT_MS,
  dispatchCommand,
  resetCommandBus,
  subscribeCommands,
} from "@vease_server/utils/command_bus";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { createSink, failTo, replyTo } from "@vease_tests/utils/command_bus_harness";
import { rejectionOf } from "@vease_tests/utils/promise_harness";

vi.setConfig({ testTimeout: 10_000 });

const SERVICE_UNAVAILABLE = 503;
const ONCE = 1;

describe("command bus, once the browser is done with a command", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    resetCommandBus();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  test("settles on its reply in time", async () => {
    const push = createSink();
    subscribeCommands({ push });
    const onSettled = vi.fn<() => void>();

    const promise = dispatchCommand("import-project", {}, { onSettled });

    expect(onSettled).not.toHaveBeenCalled();

    failTo(push, 0, "bad project");

    await expect(promise).rejects.toThrow("bad project");
    expect(onSettled).toHaveBeenCalledTimes(ONCE);
  });

  test("settles on its late reply, not at the timeout", async () => {
    const push = createSink();
    subscribeCommands({ push });
    const onSettled = vi.fn<() => void>();

    const promise = dispatchCommand("import-project", {}, { onSettled });
    await Promise.all([
      expect(promise).rejects.toThrow("in time"),
      vi.advanceTimersByTimeAsync(COMMAND_TIMEOUT_MS),
    ]);

    expect(onSettled).not.toHaveBeenCalled();

    replyTo(push, 0);
    replyTo(push, 0);

    expect(onSettled).toHaveBeenCalledTimes(ONCE);
  });

  test("gives up on a late reply that never comes", async () => {
    const push = createSink();
    subscribeCommands({ push });
    const onSettled = vi.fn<() => void>();

    const outcome = rejectionOf(dispatchCommand("import-project", {}, { onSettled }));
    await vi.advanceTimersByTimeAsync(COMMAND_TIMEOUT_MS + LATE_REPLY_WAIT_MS - 1);

    expect(onSettled).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(1);

    await expect(outcome).resolves.toBeInstanceOf(Error);
    expect(onSettled).toHaveBeenCalledTimes(ONCE);
    expect(vi.getTimerCount()).toBe(0);

    replyTo(push, 0);

    expect(onSettled).toHaveBeenCalledTimes(ONCE);
  });

  test("settles when the connection is lost after the timeout", async () => {
    const unsubscribe = subscribeCommands({ push: createSink() });
    const onSettled = vi.fn<() => void>();

    const promise = dispatchCommand("import-project", {}, { onSettled });
    await Promise.all([
      expect(promise).rejects.toThrow("in time"),
      vi.advanceTimersByTimeAsync(COMMAND_TIMEOUT_MS),
    ]);
    unsubscribe();

    expect(onSettled).toHaveBeenCalledTimes(ONCE);
  });

  test("settles when the command cannot be pushed", async () => {
    const onSettled = vi.fn<() => void>();
    subscribeCommands({
      push: () => {
        throw new Error("stream closed");
      },
    });

    await expect(dispatchCommand("import-project", {}, { onSettled })).rejects.toThrow(
      "stream closed",
    );
    expect(onSettled).toHaveBeenCalledTimes(ONCE);
  });

  test("settles when no browser subscribes in time", async () => {
    const onSettled = vi.fn<() => void>();

    const outcome = rejectionOf(dispatchCommand("import-project", {}, { onSettled }));
    await vi.advanceTimersByTimeAsync(SUBSCRIBER_WAIT_MS);

    await expect(outcome).resolves.toMatchObject({ statusCode: SERVICE_UNAVAILABLE });
    expect(onSettled).toHaveBeenCalledTimes(ONCE);
  });

  test("settles when the bus is reset", async () => {
    subscribeCommands({ push: createSink() });
    const onSettled = vi.fn<() => void>();

    const outcome = rejectionOf(dispatchCommand("import-project", {}, { onSettled }));
    await vi.advanceTimersByTimeAsync(COMMAND_TIMEOUT_MS);
    resetCommandBus();

    await expect(outcome).resolves.toBeInstanceOf(Error);
    expect(onSettled).toHaveBeenCalledTimes(ONCE);
  });
});
