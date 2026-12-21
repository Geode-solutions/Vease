// Third party imports
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { consola } from "consola";
import { useInfraStore } from "@ogw_front/stores/infra";

// Local imports
import { MODELING, fakeMicroservice } from "@vease_tests/utils/extension_api_harness";
import { type SseStream, sseStream } from "@vease_tests/utils/sse_stream";
import { createMicroservice } from "@vease/utils/extension_api/microservice";
import { fetchSignal } from "@vease_tests/utils/fetch_response";
import { setupActivePinia } from "@vease_tests/utils";

vi.setConfig({ testTimeout: 10_000 });

const TOKEN = "instance-token";
const AUTHORIZATION = `Bearer ${TOKEN}`;
const HTTP_UNAUTHORIZED = 401;
// Past the 3 attempts of the event stream, 1 s apart
const TOKEN_DELAY_MS = 3000;

describe("extension api microservice and the instance token", () => {
  let stream: SseStream = sseStream();
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    setupActivePinia();
    useInfraStore().set_microservices_token(TOKEN);
    stream = sseStream();
    fetchMock.mockReset();
    fetchMock.mockResolvedValue(stream.response);
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  test("events and authHeaders need a registered microservice", () => {
    const { microservice } = createMicroservice(MODELING);
    const message = "No microservice is registered";

    expect(() => microservice.events(["done"], vi.fn<() => void>())).toThrow(message);
    expect(() => microservice.authHeaders()).toThrow(message);
  });

  test("events reads the events of the registered microservice with the instance token", async () => {
    const debug = vi.spyOn(consola, "debug").mockReturnValue(undefined);
    const { microservice } = createMicroservice(MODELING);
    await microservice.register(fakeMicroservice("compute"));

    microservice.events(["done"], vi.fn<() => void>());

    expect(debug).not.toHaveBeenCalled();

    await vi.waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/compute/events",
        expect.objectContaining({
          headers: { Accept: "text/event-stream", Authorization: AUTHORIZATION },
        }),
      );
    });
  });

  test("events delivers the listened events only, their JSON data parsed", async () => {
    const { microservice } = createMicroservice(MODELING);
    await microservice.register(fakeMicroservice("compute"));
    const onEvent = vi.fn<(event: string, data: unknown) => void>();

    microservice.events(["done", "log"], onEvent);
    stream.push('event: other\ndata: {"id": 1}\n\n');
    stream.push('event: done\ndata: {"id": 2}\n\n');
    stream.push("event: log\ndata: plain text\n\n");

    await vi.waitFor(() => {
      expect(onEvent).toHaveBeenCalledWith("log", "plain text");
    });

    expect(onEvent.mock.calls).toStrictEqual([
      ["done", { id: 2 }],
      ["log", "plain text"],
    ]);
  });

  test("the function events returns closes the stream", async () => {
    const { microservice } = createMicroservice(MODELING);
    await microservice.register(fakeMicroservice("compute"));

    const close = microservice.events(["done"], vi.fn<() => void>());
    await vi.waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith("/compute/events", expect.anything());
    });

    expect(fetchSignal(fetchMock).aborted).toBe(false);

    close();

    expect(fetchSignal(fetchMock).aborted).toBe(true);
  });

  test("dispose closes the streams still open", async () => {
    const { microservice, dispose } = createMicroservice(MODELING);
    await microservice.register(fakeMicroservice("compute"));

    microservice.events(["done"], vi.fn<() => void>());
    await vi.waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith("/compute/events", expect.anything());
    });
    dispose();

    expect(fetchSignal(fetchMock).aborted).toBe(true);
  });

  test("authHeaders gives the instance token for the requests outside `request`, such as a ping", async () => {
    const { microservice } = createMicroservice(MODELING);
    await microservice.register(fakeMicroservice("compute"));

    expect(microservice.authHeaders()).toStrictEqual({ Authorization: AUTHORIZATION });
  });
});

describe("extension api microservice events before the instance token", () => {
  let stream: SseStream = sseStream();
  // Like the microservices: a request without the instance token is refused
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    setupActivePinia();
    stream = sseStream();
    fetchMock.mockReset();
    fetchMock.mockImplementation(async (_url, init) => {
      await Promise.resolve();
      const headers = new Headers(init?.headers);
      if (headers.get("Authorization") === AUTHORIZATION) {
        return stream.response;
      }
      return new Response(undefined, { status: HTTP_UNAUTHORIZED });
    });
    vi.stubGlobal("fetch", fetchMock);
    vi.spyOn(consola, "warn").mockReturnValue(undefined);
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  test("events waits for the instance token, without using up its attempts", async () => {
    const error = vi.spyOn(consola, "error").mockReturnValue(undefined);
    const debug = vi.spyOn(consola, "debug").mockReturnValue(undefined);
    const { microservice } = createMicroservice(MODELING);
    await microservice.register(fakeMicroservice("compute"));

    microservice.events(["done"], vi.fn<() => void>());
    await vi.advanceTimersByTimeAsync(TOKEN_DELAY_MS);

    expect(debug).toHaveBeenCalledExactlyOnceWith(expect.stringContaining('"compute"'));

    useInfraStore().set_microservices_token(TOKEN);
    await vi.advanceTimersByTimeAsync(0);

    expect(fetchMock).toHaveBeenCalledExactlyOnceWith(
      "/compute/events",
      expect.objectContaining({
        headers: { Accept: "text/event-stream", Authorization: AUTHORIZATION },
      }),
    );
    expect(error).not.toHaveBeenCalled();
  });

  test("closing the stream before the instance token never opens it", async () => {
    const { microservice } = createMicroservice(MODELING);
    await microservice.register(fakeMicroservice("compute"));

    const close = microservice.events(["done"], vi.fn<() => void>());
    await vi.advanceTimersByTimeAsync(TOKEN_DELAY_MS);
    close();
    useInfraStore().set_microservices_token(TOKEN);
    await vi.advanceTimersByTimeAsync(TOKEN_DELAY_MS);

    expect(fetchMock).not.toHaveBeenCalled();
  });

  test("dispose before the instance token never opens the stream", async () => {
    const { microservice, dispose } = createMicroservice(MODELING);
    await microservice.register(fakeMicroservice("compute"));

    microservice.events(["done"], vi.fn<() => void>());
    dispose();
    useInfraStore().set_microservices_token(TOKEN);
    await vi.advanceTimersByTimeAsync(TOKEN_DELAY_MS);

    expect(fetchMock).not.toHaveBeenCalled();
  });
});
