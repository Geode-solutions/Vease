// The controller client test doubles: the command stream, the commands it pushes and a handler held open

const COMMAND_TIMEOUT_MS = 60_000;

function commandMessage(requestId: string, command: string, timeout = COMMAND_TIMEOUT_MS): string {
  return JSON.stringify({ requestId, command, params: {}, timeout });
}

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

let releaseHeld = noop;

// oxlint-disable-next-line eslint/require-await -- the promise is settled by the test
async function holdUntilReleased(): Promise<unknown> {
  // oxlint-disable-next-line promise/avoid-new -- a manual gate is the only way to hold a handler open
  return new Promise((resolve) => {
    releaseHeld = (): void => {
      resolve("a");
    };
  });
}

// Settles the handler held by holdUntilReleased
function releaseHeldHandler(): void {
  releaseHeld();
}

export {
  COMMAND_TIMEOUT_MS,
  FakeEventSource,
  commandMessage,
  holdUntilReleased,
  latest,
  noop,
  releaseHeldHandler,
};
