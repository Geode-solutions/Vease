import { type Mock, afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { consola } from "consola";
import { readEventStream } from "@vease/utils/events/sse_reader";
import { sseStream } from "@vease_tests/utils/sse_stream";

vi.setConfig({ testTimeout: 10_000 });

const EVENTS_URL = "http://localhost:5000/events";
const RETRIES = 3;
const HTTP_UNAUTHORIZED = 401;
// "é" is two bytes in UTF-8: the network may deliver them in different chunks
const E_ACUTE = new TextEncoder().encode("é");

function streamOptions(onEvent: (event: string, data: string) => void): {
  connection: () => { url: string; headers: Record<string, string> };
  onEvent: (event: string, data: string) => void;
  retries: number;
  delayMs: number;
  onFailed: Mock<() => void>;
  signal: AbortSignal;
} {
  return {
    connection: () => ({ url: EVENTS_URL, headers: { Authorization: "Bearer instance-token" } }),
    onEvent,
    retries: RETRIES,
    delayMs: 0,
    onFailed: vi.fn<() => void>(),
    signal: new AbortController().signal,
  };
}

describe("readEventStream()", () => {
  // The failures are logged: kept out of the test output, and counted
  let warn = vi.spyOn(consola, "warn");

  beforeEach(() => {
    warn = vi.spyOn(consola, "warn").mockReturnValue(undefined);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  test("parses an event split across chunks", async () => {
    const stream = sseStream(
      "event: save_vie",
      "wable_file\nda",
      'ta: {"name": "',
      E_ACUTE.subarray(0, 1),
      E_ACUTE.subarray(1),
      '"}\n',
      "\n",
    );
    vi.stubGlobal("fetch", vi.fn<typeof fetch>().mockResolvedValue(stream.response));
    const onEvent = vi.fn<(event: string, data: string) => void>();

    void readEventStream(streamOptions(onEvent));

    await vi.waitFor(() => {
      expect(onEvent).toHaveBeenCalledWith("save_viewable_file", '{"name": "é"}');
    });

    expect(warn).not.toHaveBeenCalled();
  });

  test("ignores the keep-alive comments of the back", async () => {
    const stream = sseStream(": keep-alive\n\n", "event: done\ndata: {}\n\n");
    vi.stubGlobal("fetch", vi.fn<typeof fetch>().mockResolvedValue(stream.response));
    const onEvent = vi.fn<(event: string, data: string) => void>();

    void readEventStream(streamOptions(onEvent));

    await vi.waitFor(() => {
      expect(onEvent).toHaveBeenCalledExactlyOnceWith("done", "{}");
    });
  });

  test("sends the headers of the connection", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(sseStream().response);
    vi.stubGlobal("fetch", fetchMock);

    void readEventStream(streamOptions(vi.fn<(event: string, data: string) => void>()));

    await vi.waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        EVENTS_URL,
        expect.objectContaining({ headers: { Authorization: "Bearer instance-token" } }),
      );
    });
  });

  test("retries 3 times then stops", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockRejectedValue(new TypeError("Failed to fetch"));
    vi.stubGlobal("fetch", fetchMock);
    const options = streamOptions(vi.fn<(event: string, data: string) => void>());

    await readEventStream(options);

    expect(fetchMock).toHaveBeenCalledTimes(RETRIES);
    expect(options.onFailed).toHaveBeenCalledExactlyOnceWith();
    expect(warn).toHaveBeenCalledTimes(RETRIES);
  });

  test("a refused connection counts as a failure", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response(undefined, { status: HTTP_UNAUTHORIZED }));
    vi.stubGlobal("fetch", fetchMock);
    const options = streamOptions(vi.fn<(event: string, data: string) => void>());

    await readEventStream(options);

    expect(fetchMock).toHaveBeenCalledTimes(RETRIES);
    expect(options.onFailed).toHaveBeenCalledExactlyOnceWith();
    expect(warn).toHaveBeenCalledTimes(RETRIES);
  });

  test("reconnects when the back ends the stream", async () => {
    const first = sseStream("event: done\ndata: 1\n\n");
    first.close();
    const second = sseStream("event: done\ndata: 2\n\n");
    vi.stubGlobal(
      "fetch",
      vi
        .fn<typeof fetch>()
        .mockResolvedValueOnce(first.response)
        .mockResolvedValueOnce(second.response),
    );
    const onEvent = vi.fn<(event: string, data: string) => void>();

    void readEventStream(streamOptions(onEvent));

    await vi.waitFor(() => {
      expect(onEvent).toHaveBeenCalledWith("done", "2");
    });

    // The end of a stream is no failure
    expect(warn).not.toHaveBeenCalled();
  });
});
