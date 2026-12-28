import { HEADERS_BY_MODE, startInstance } from "@vease_tests/utils/instance_token_modes";
import { type SseStream, sseStream } from "@vease_tests/utils/sse_stream";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import {
  commandMessage,
  createHeldHandler,
  noop,
} from "@vease_tests/utils/controller_client_harness";
import { connectControllerClient, controllerHandlers } from "@vease/utils/controller/index";
import { appMode } from "@ogw_shared/app_mode";
import { consola } from "consola";
import { flushPromises } from "@vue/test-utils";
import { setupActivePinia } from "@vease_tests/utils";
import { useAppStore } from "@ogw_front/stores/app";

vi.setConfig({ testTimeout: 10_000 });

const HTTP_UNAUTHORIZED = 401;
const FIRST_RETRY_MS = 1000;
const SECOND_RETRY_MS = 2000;
const MAX_RETRY_MS = 5000;
// More than the 3 attempts of the back stream
const MAX_ENDS = 6;

function commandEvent(requestId: string, command: string): string {
  return `event: command\ndata: ${commandMessage(requestId, command)}\n\n`;
}

function streamUrl(): string {
  return `${useAppStore().base_url}/api/controller/internal/commands/stream`;
}

function endedStream(): Response {
  const stream = sseStream();
  stream.close();
  return stream.response;
}

describe("the command stream", () => {
  const fetchMock = vi.fn<typeof fetch>();
  const heldHandler = createHeldHandler();

  beforeEach(() => {
    // The connection failures are logged: kept out of the test output
    vi.spyOn(consola, "warn").mockImplementation(noop);
    setupActivePinia();
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
    // The replies are tested in index.nuxt.test.ts
    vi.stubGlobal("$fetch", vi.fn<() => Promise<unknown>>().mockResolvedValue({}));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
    for (const name of Object.keys(controllerHandlers)) {
      Reflect.deleteProperty(controllerHandlers, name);
    }
  });

  describe("once open", () => {
    let stream: SseStream = sseStream();

    beforeEach(() => {
      stream = sseStream();
      fetchMock.mockResolvedValue(stream.response);
    });

    test("runs the commands it receives, one after the other", async () => {
      const first = vi.fn<() => Promise<unknown>>().mockImplementation(heldHandler.hold);
      const second = vi.fn<() => Promise<unknown>>().mockResolvedValue("b");
      controllerHandlers.first = first;
      controllerHandlers.second = second;

      connectControllerClient();
      stream.push(commandEvent("r1", "first") + commandEvent("r2", "second"));
      await vi.waitFor(() => {
        expect(first).toHaveBeenCalledWith({}, expect.anything());
      });

      expect(second).not.toHaveBeenCalled();

      heldHandler.release();

      await vi.waitFor(() => {
        expect(second).toHaveBeenCalledWith({}, expect.anything());
      });
    });

    test("ignores the events that are no command", async () => {
      const ignored = vi.fn<() => Promise<unknown>>().mockResolvedValue("a");
      const received = vi.fn<() => Promise<unknown>>().mockResolvedValue("b");
      controllerHandlers.ignored = ignored;
      controllerHandlers.received = received;

      connectControllerClient();
      stream.push(`data: ${commandMessage("r1", "ignored")}\n\n`);
      stream.push(commandEvent("r2", "received"));
      await vi.waitFor(() => {
        expect(received).toHaveBeenCalledWith({}, expect.anything());
      });

      expect(ignored).not.toHaveBeenCalled();
    });

    test("ignores the keep-alive events without a log", async () => {
      const logs = (["debug", "info", "warn", "error"] as const).map((level) =>
        vi.spyOn(consola, level).mockImplementation(noop),
      );
      const received = vi.fn<() => Promise<unknown>>().mockResolvedValue("a");
      controllerHandlers.received = received;

      connectControllerClient();
      stream.push("event: keep-alive\ndata: \n\n");
      stream.push(commandEvent("r1", "received"));
      await vi.waitFor(() => {
        expect(received).toHaveBeenCalledExactlyOnceWith({}, expect.anything());
      });

      expect(logs.flatMap((log) => log.mock.calls)).toStrictEqual([]);
    });

    test.each(HEADERS_BY_MODE)(
      "sent the headers $headers in $mode mode",
      async ({ mode, headers }) => {
        startInstance(mode);

        connectControllerClient();
        await flushPromises();

        expect(fetchMock).toHaveBeenCalledExactlyOnceWith(
          streamUrl(),
          expect.objectContaining({ headers: { Accept: "text/event-stream", ...headers } }),
        );
      },
    );
  });

  describe("once lost", () => {
    beforeEach(() => {
      vi.useFakeTimers();
    });

    test.each([
      {
        failure: "a network error",
        attempt: async (): Promise<Response> => {
          await Promise.resolve();
          throw new TypeError("Failed to fetch");
        },
      },
      {
        failure: "a 401",
        attempt: async (): Promise<Response> => {
          await Promise.resolve();
          return new Response(undefined, { status: HTTP_UNAUTHORIZED });
        },
      },
    ])("reopens after $failure with a growing delay, capped, forever", async ({ attempt }) => {
      fetchMock.mockImplementation(attempt);
      connectControllerClient();
      const delays = [FIRST_RETRY_MS, SECOND_RETRY_MS, MAX_RETRY_MS, MAX_RETRY_MS, MAX_RETRY_MS];
      for (const [index, delay] of delays.entries()) {
        // oxlint-disable-next-line eslint/no-await-in-loop -- each retry is scheduled after the previous failure
        await vi.advanceTimersByTimeAsync(delay - 1);

        expect(fetchMock).toHaveBeenCalledTimes(index + 1);

        // oxlint-disable-next-line eslint/no-await-in-loop -- each retry is scheduled after the previous failure
        await vi.advanceTimersByTimeAsync(1);

        expect(fetchMock).toHaveBeenCalledTimes(index + 2);
      }
    });

    test("reopens a stream the server ended after the shortest delay, every time", async () => {
      fetchMock.mockImplementation(async () => {
        await Promise.resolve();
        return endedStream();
      });
      connectControllerClient();
      await vi.advanceTimersByTimeAsync(FIRST_RETRY_MS * MAX_ENDS);

      expect(fetchMock).toHaveBeenCalledTimes(MAX_ENDS + 1);
    });

    test("restarts from the shortest delay once a stream opened", async () => {
      fetchMock
        .mockRejectedValueOnce(new TypeError("Failed to fetch"))
        .mockRejectedValueOnce(new TypeError("Failed to fetch"))
        .mockResolvedValueOnce(endedStream())
        .mockRejectedValue(new TypeError("Failed to fetch"));
      connectControllerClient();
      await vi.advanceTimersByTimeAsync(FIRST_RETRY_MS + SECOND_RETRY_MS);

      expect(fetchMock).toHaveBeenCalledTimes(3);

      await vi.advanceTimersByTimeAsync(FIRST_RETRY_MS);

      expect(fetchMock).toHaveBeenCalledTimes(4);
    });

    test("reads the instance token again at each attempt", async () => {
      fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));
      startInstance(appMode.CLOUD, "old-token");
      connectControllerClient();
      await vi.advanceTimersByTimeAsync(0);
      startInstance(appMode.CLOUD, "new-token");
      await vi.advanceTimersByTimeAsync(FIRST_RETRY_MS);

      expect(
        fetchMock.mock.calls.map(([, init]) => new Headers(init?.headers).get("Authorization")),
      ).toStrictEqual(["Bearer old-token", "Bearer new-token"]);
    });
  });
});
