const COMMAND_TIMEOUT_MS = 60_000;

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

export { COMMAND_TIMEOUT_MS, commandMessage, createHeldHandler, noop };
