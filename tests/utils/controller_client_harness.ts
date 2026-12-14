const COMMAND_TIMEOUT_MS = 60_000;

class FakeEventSource extends EventTarget {
  public static readonly CONNECTING = 0;
  public static readonly OPEN = 1;
  public static readonly CLOSED = 2;
  public static readonly instances: FakeEventSource[] = [];
  public readyState: number = FakeEventSource.CONNECTING;
  public readonly url: string;

  public constructor(url: string) {
    super();
    this.url = url;
    FakeEventSource.instances.push(this);
  }

  public fail(readyState: number): void {
    this.readyState = readyState;
    this.dispatchEvent(new Event("error"));
  }
}

// A handler held open until the test releases it
interface HeldHandler {
  hold: () => Promise<unknown>;
  release: () => void;
}

function commandMessage(requestId: string, command: string, timeout = COMMAND_TIMEOUT_MS): string {
  return JSON.stringify({ requestId, command, params: {}, timeout });
}

function noop(): void {
  // Intentionally empty
}

function latest(): FakeEventSource {
  const instance = FakeEventSource.instances.at(-1);
  if (instance === undefined) {
    throw new Error("no EventSource was opened");
  }
  return instance;
}

function createHeldHandler(): HeldHandler {
  const heldHandler: HeldHandler = {
    release: noop,
    hold: async (): Promise<unknown> => {
      const { promise, resolve } = Promise.withResolvers<unknown>();
      heldHandler.release = (): void => {
        resolve("a");
      };
      const result = await promise;
      return result;
    },
  };
  return heldHandler;
}

export { COMMAND_TIMEOUT_MS, FakeEventSource, commandMessage, createHeldHandler, latest, noop };
