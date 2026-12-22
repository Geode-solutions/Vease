// Node imports
import path from "node:path";

// Third party imports
import {
  MICROSERVICES_TOKEN_ENV,
  generateMicroservicesToken,
} from "@geode/opengeodeweb-front/server/utils/microservices_token.js";
import { type UtilityProcess, utilityProcess } from "electron";
import { consola } from "consola";
import { getAvailablePort } from "@geode/opengeodeweb-front/server/utils/scripts.js";

// The microservices token of each window's server, by webContents id
const windowTokens = new Map<number, string>();

// What the token record reads of a BrowserWindow
interface TokenWindow {
  readonly webContents: { readonly id: number };
  once: (event: "closed", listener: () => void) => unknown;
}

// Each server gets its own microservices token: another window or app cannot drive its microservices
async function createServer(): Promise<{ server: UtilityProcess; PORT: number; token: string }> {
  const serverPath = path.join(process.resourcesPath, "web", "server", "index.mjs");

  consola.info(`Starting server ${serverPath}`);

  const PORT = await getAvailablePort();
  const token = generateMicroservicesToken();
  const server = utilityProcess.fork(serverPath, [], {
    env: {
      ...process.env,
      MODE: "DESKTOP",
      PORT: String(PORT),
      RESOURCES_PATH: process.resourcesPath,
      [MICROSERVICES_TOKEN_ENV]: token,
    },
    stdio: "pipe",
  });

  server.stdout?.on("data", (data: Buffer) => {
    consola.info(`[NITRO] ${data.toString()}`);
  });
  server.stderr?.on("data", (data: Buffer) => {
    consola.info(`[NITRO] ${data.toString()}`);
  });
  return { server, PORT, token };
}

function recordWindowToken(window: TokenWindow, token: string): void {
  const { id } = window.webContents;
  windowTokens.set(id, token);
  window.once("closed", () => {
    windowTokens.delete(id);
  });
}

function windowMicroservicesToken(webContentsId: number): string | undefined {
  return windowTokens.get(webContentsId);
}

export { createServer, recordWindowToken, windowMicroservicesToken };
