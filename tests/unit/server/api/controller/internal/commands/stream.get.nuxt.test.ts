import { type RouteServer, serveRoute } from "@vease_tests/utils/event_stream_client";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { dispatchCommand, resetCommandBus } from "@vease_server/utils/command_bus";
import { createEventStream } from "h3";
import { createMockEvent } from "@vease_tests/utils/server_utils";
import { flushPromises } from "@vue/test-utils";
import streamHandler from "@vease_server/api/controller/internal/commands/stream.get";

vi.setConfig({ testTimeout: 10_000 });

vi.mock(import("h3"), async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    createEventStream: vi.fn<typeof createEventStream>(actual.createEventStream),
  };
});

const KEEP_ALIVE_MS = 25_000;
const KEEP_ALIVE = "event: keep-alive\ndata: ";

describe("the GET /api/controller/internal/commands/stream endpoint", () => {
  let server: RouteServer | undefined = undefined;

  async function connect(): ReturnType<RouteServer["connect"]> {
    server = await serveRoute(streamHandler);
    const client = await server.connect();
    return client;
  }

  beforeEach(() => {
    // The network keeps its own timers
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
  });

  afterEach(() => {
    server?.close();
    resetCommandBus();
    vi.useRealTimers();
  });

  test("sends its headers and an event at once, before any command", async () => {
    const client = await connect();

    expect(client.contentType).toBe("text/event-stream");
    await expect(client.events(1)).resolves.toStrictEqual([KEEP_ALIVE]);
  });

  test("sends an event at each interval, beside the commands", async () => {
    const client = await connect();
    vi.advanceTimersByTime(KEEP_ALIVE_MS - 1);
    void dispatchCommand("view-reset", {});
    const command: unknown = expect.stringMatching(/^event: command\ndata: .*"view-reset"/u);

    await expect(client.events(2)).resolves.toStrictEqual([KEEP_ALIVE, command]);

    vi.advanceTimersByTime(1);

    await expect(client.events(3)).resolves.toStrictEqual([KEEP_ALIVE, command, KEEP_ALIVE]);

    vi.advanceTimersByTime(KEEP_ALIVE_MS);

    await expect(client.events(4)).resolves.toStrictEqual([
      KEEP_ALIVE,
      command,
      KEEP_ALIVE,
      KEEP_ALIVE,
    ]);
  });

  test("stops once the client left", async () => {
    const client = await connect();

    expect(vi.getTimerCount()).toBe(1);

    await client.disconnect();
    await flushPromises();

    expect(vi.getTimerCount()).toBe(0);
  });

  // An unhandled rejection fails the run
  test("stops once an event cannot be sent", async () => {
    const event = createMockEvent();
    const stream = createEventStream(event);
    const push = vi.spyOn(stream, "push").mockRejectedValue(new TypeError("The stream is closed"));
    vi.mocked(createEventStream).mockReturnValueOnce(stream);

    await streamHandler(event);
    await flushPromises();

    expect(push).toHaveBeenCalledExactlyOnceWith({ event: "keep-alive", data: "" });
    expect(vi.getTimerCount()).toBe(0);
  });
});
