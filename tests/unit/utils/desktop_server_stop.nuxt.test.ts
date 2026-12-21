import { type Mock, afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { setImmediate as flushPromises } from "node:timers/promises";
import { stopServer } from "~~/utils/desktop_server_stop";

vi.setConfig({ testTimeout: 10_000 });

const PORT = 4000;
const FAKE_PID = 1234;
const SHORT_TIMEOUT_MS = 50;

interface FakeServer {
  pid: number | undefined;
  kill: Mock<() => boolean>;
  once: (event: "exit", listener: () => void) => void;
  exit: () => void;
}

function fakeServer(): FakeServer {
  const exitListeners: (() => void)[] = [];
  const server: FakeServer = {
    pid: FAKE_PID,
    kill: vi.fn<() => boolean>(() => true),
    once: (_event, listener) => {
      exitListeners.push(listener);
    },
    exit: () => {
      server.pid = undefined;
      for (const listener of exitListeners.splice(0)) {
        listener();
      }
    },
  };
  return server;
}

describe("stopServer()", () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  test("resolves only once the server process has exited", async () => {
    const server = fakeServer();
    fetchMock.mockResolvedValue(new Response());
    let stopped = false;

    const stopping = (async (): Promise<void> => {
      await stopServer(server, PORT);
      stopped = true;
    })();
    await vi.waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        `http://localhost:${PORT}/api/local/app/kill`,
        expect.objectContaining({ method: "POST" }),
      );
    });
    // Runs every pending promise callback: the kill request has answered
    await flushPromises();

    expect(stopped).toBe(false);

    server.exit();
    await stopping;

    expect(stopped).toBe(true);
    expect(server.kill).not.toHaveBeenCalled();
  });

  test("still waits for the exit when the server drops the kill request", async () => {
    const server = fakeServer();
    fetchMock.mockImplementation(() => {
      server.exit();
      throw new TypeError("fetch failed");
    });

    await stopServer(server, PORT);

    expect(server.kill).not.toHaveBeenCalled();
  });

  test("kills the server process when it does not exit in time", async () => {
    const server = fakeServer();
    fetchMock.mockResolvedValue(new Response());

    await stopServer(server, PORT, SHORT_TIMEOUT_MS);

    expect(server.kill).toHaveBeenCalledWith();
  });

  test("does nothing when the server process has already exited", async () => {
    const server = fakeServer();
    server.pid = undefined;

    await stopServer(server, PORT);

    expect(fetchMock).not.toHaveBeenCalled();
    expect(server.kill).not.toHaveBeenCalled();
  });
});
