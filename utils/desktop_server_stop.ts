// Node imports
import { setTimeout } from "node:timers/promises";

// Third party imports
import { consola } from "consola";

// What stopServer needs from Electron's UtilityProcess
interface ServerProcess {
  // Undefined once the process has exited
  pid: number | undefined;
  kill: () => boolean;
  once: (event: "exit", listener: () => void) => unknown;
}

const SERVER_EXIT_TIMEOUT_MS = 10_000;

async function exitOf(server: ServerProcess): Promise<true> {
  const { promise: exited, resolve } = Promise.withResolvers<undefined>();
  server.once("exit", () => {
    resolve(undefined);
  });
  await exited;
  return true;
}

// Starts listening at once, so that an exit during the kill request is not missed
async function waitForExit(server: ServerProcess, timeoutMs: number): Promise<boolean> {
  const controller = new AbortController();
  const { signal } = controller;
  try {
    return await Promise.race([exitOf(server), setTimeout(timeoutMs, false, { signal })]);
  } finally {
    controller.abort();
  }
}

// Nitro stops the microservices from its exit handler.
// Electron force-kills its utility processes when quitting, which skips that handler.
// So Electron must quit only once Nitro has exited, or the microservices keep running.
async function stopServer(
  server: ServerProcess,
  port: number,
  timeoutMs = SERVER_EXIT_TIMEOUT_MS,
): Promise<void> {
  if (server.pid === undefined) {
    return;
  }
  const exited = waitForExit(server, timeoutMs);
  consola.info("Killing server process", { port });
  try {
    await fetch(`http://localhost:${port}/api/local/app/kill`, {
      method: "POST",
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (error) {
    // The server exits before it answers
    consola.debug("Kill request ended without an answer", error);
  }
  if (!(await exited)) {
    consola.warn(
      `Server process did not exit within ${timeoutMs} ms, killing it: the microservices may keep running`,
    );
    server.kill();
  }
}

export { stopServer };
