// oxlint-disable promise/prefer-await-to-callbacks

// Node imports
import path from "node:path";

// Third party imports
import {
  BrowserWindow,
  type Streams,
  type UtilityProcess,
  type WebFrameMain,
  app,
  shell,
} from "electron";
import { createServer, recordWindowToken } from "./desktop_server";
import { setAppBaseUrl, setIsAppReady } from "@geode/opengeodeweb-front/shared/scripts.js";
import { consola } from "consola";
import { getMicroservicesToken } from "@geode/opengeodeweb-front/server/utils/microservices_token.js";

// Local imports
import { logBrowserConsole } from "./browser_console";
import { stopServer } from "./desktop_server_stop";
import { warnUnsharedDevToken } from "./desktop_dev_token";
import { windowIconPath } from "./desktop_icon";
import { withWildcardCors } from "./desktop_cors";

// Local constants
const __dirname = import.meta.dirname;
const MIN_WINDOW_WIDTH = 1000;
const MIN_WINDOW_HEIGHT = 700;

interface NewWindow {
  window: BrowserWindow;
  baseUrl: string;
  cleanup: () => void | Promise<void>;
  token: string;
}

function frameStreams(frame: WebFrameMain | null): Streams {
  if (frame) {
    return { video: frame };
  }
  return {};
}

function setupBrowserWindow(): BrowserWindow {
  const window = new BrowserWindow({
    title: "Vease - New project",
    icon: windowIconPath(),
    center: true,
    webPreferences: {
      nodeIntegrationInWorker: true,
      contextIsolation: true,
      nodeIntegration: true,
      webSecurity: true,
      preload: path.join(__dirname, "preload.js"),
    },
  });
  window.setMenuBarVisibility(false);
  window.maximize();
  window.setMinimumSize(MIN_WINDOW_WIDTH, MIN_WINDOW_HEIGHT);

  window.webContents.session.webRequest.onBeforeSendHeaders((details, callback) => {
    callback({ requestHeaders: { Origin: "*", ...details.requestHeaders } });
  });

  // Screenshots including the UI capture the requesting frame directly, without a source picker
  window.webContents.session.setDisplayMediaRequestHandler((request, callback) => {
    callback(frameStreams(request.frame));
  });

  window.webContents.setWindowOpenHandler(({ url }) => {
    void shell.openExternal(url);
    return { action: "deny" };
  });

  window.webContents.session.webRequest.onHeadersReceived((details, callback) => {
    callback({ responseHeaders: withWildcardCors(details.responseHeaders) });
  });

  void window.webContents.session.clearData({ dataTypes: ["cache"] });
  void (async (): Promise<void> => {
    try {
      await window.webContents.session.clearCache();
      consola.info("Vease cache cleared!");
    } catch (error) {
      consola.error("[Electron] Failed to clear cache", error);
    }
  })();

  window.webContents.on("console-message", (details) => {
    logBrowserConsole(details.level, details.message);
  });
  return window;
}

// oxlint-disable-next-line eslint/require-await
async function waitForServerReady(
  server: UtilityProcess,
  expectedResponse: string,
  signal: AbortSignal,
): Promise<void> {
  // oxlint-disable-next-line promise/avoid-new
  return new Promise((resolve, reject) => {
    const subscriptions: (() => void)[] = [];
    function cleanup(): void {
      for (const unsubscribe of subscriptions) {
        unsubscribe();
      }
    }
    function onData(data: Buffer): void {
      if (data.toString().includes(expectedResponse)) {
        cleanup();
        resolve();
      }
    }
    function onExit(code: number | null): void {
      cleanup();
      reject(new Error(`Server process exited before becoming ready (code ${String(code)})`));
    }
    function onAbort(): void {
      cleanup();
      reject(new Error("Aborted while waiting for server to be ready"));
    }
    server.stdout?.on("data", onData);
    subscriptions.push(() => {
      server.stdout?.off("data", onData);
    });
    server.stderr?.on("data", onData);
    subscriptions.push(() => {
      server.stderr?.off("data", onData);
    });
    server.on("exit", onExit);
    subscriptions.push(() => {
      server.off("exit", onExit);
    });
    signal.addEventListener("abort", onAbort, { once: true });
    subscriptions.push(() => {
      signal.removeEventListener("abort", onAbort);
    });
  });
}

async function loadDevServer(window: BrowserWindow): Promise<string> {
  const devServerUrl = process.env.VITE_DEV_SERVER_URL;
  consola.info("VITE_DEV_SERVER_URL", devServerUrl);
  if (devServerUrl === undefined || devServerUrl === "") {
    throw new Error("VITE_DEV_SERVER_URL is not set in development mode");
  }
  // The dev server outlives Electron restarts: forget the readiness of a previous window
  await setIsAppReady(devServerUrl, false);
  void window.loadURL(devServerUrl);
  window.on("ready-to-show", () => {
    window.webContents.openDevTools();
  });
  await setAppBaseUrl(devServerUrl);
  return devServerUrl;
}

function logMissingCleanup(): void {
  consola.info("No cleanup function defined");
}

async function startPackagedServer(window: BrowserWindow): Promise<Omit<NewWindow, "window">> {
  const { server, PORT, token } = await createServer();
  // Recorded before the page loads: it sends its project folder as soon as it starts
  recordWindowToken(window, token);

  const controller = new AbortController();
  const expectedResponse = `Listening on http://[::]:${PORT}`;
  await waitForServerReady(server, expectedResponse, controller.signal);
  const baseUrl = `http://localhost:${PORT}`;
  void window.loadURL(baseUrl);
  await setAppBaseUrl(baseUrl);

  async function cleanup(): Promise<void> {
    await stopServer(server, PORT);
  }
  return { baseUrl, cleanup, token };
}

async function createNewWindow(): Promise<NewWindow> {
  const window = setupBrowserWindow();

  consola.info("app.isPackaged", app.isPackaged);
  await window.webContents.session.clearStorageData();

  if (app.isPackaged) {
    return { window, ...(await startPackagedServer(window)) };
  }

  // Every window shares the dev server, whose token is the one of the environment when it is set
  warnUnsharedDevToken();
  const token = getMicroservicesToken();
  recordWindowToken(window, token);
  const baseUrl = await loadDevServer(window);
  return { window, baseUrl, cleanup: logMissingCleanup, token };
}

interface ParsedArgs {
  flags: string[];
  files: string[];
  raw: string[];
}

function parseArgs(): ParsedArgs {
  const args = process.argv.slice(app.isPackaged ? 1 : 2);
  return {
    flags: args.filter((argument) => argument.startsWith("--")),
    files: args.filter((argument) => !argument.startsWith("-")),
    raw: args,
  };
}

export { createNewWindow, parseArgs };
export { windowMicroservicesToken } from "./desktop_server";
export {
  saveCredentials,
  getCredentials,
  deleteCredentials,
  rejectCredentials,
  takeEnvCredentials,
} from "./desktop_credentials";
