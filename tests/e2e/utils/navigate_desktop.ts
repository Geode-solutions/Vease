// Third party imports
import { type ElectronApplication, _electron as electron } from "playwright";
import { type Page, expect } from "@playwright/test";
import type { BrowserWindow } from "electron";
import { consola } from "consola";

// Local imports
import { LOCALE, PAGE_HEIGHT, PAGE_WIDTH, WAIT_TIMES } from "./navigate_config";
import { findAppExecutable } from "./navigate_executable";
import { signInUnlessSignedIn } from "./navigate_sign_in";
import { waitForAppReady } from "./navigate_ready";

// Constants
// Once the form is signed in, the app gets the app ready wait then the Import button wait to load: a session
// Restored by the app (saved credentials) loads within the sign in wait, so that wait gets both
const LOAD_WAITS = 2;
const AUTO_SIGN_IN_TIMEOUT = LOAD_WAITS * WAIT_TIMES.desktop;

async function runDesktopBuild(): Promise<{
  electronApp: ElectronApplication;
  firstWindow: Page;
}> {
  // Find the latest build in the out directory
  const appInfo = findAppExecutable();
  consola.debug({ appInfo });
  // Set the CI environment variable to true
  //oxlint-disable-next-line id-length
  process.env.CI = "e2e";
  const args = ["--no-sandbox", "--no-update", "--enable-unsafe-swiftshader", `--lang=${LOCALE}`];
  // The userData folder of the worker (see fixtures.ts): on Windows, Electron ignores APPDATA
  const userDataPath = process.env.VEASE_E2E_USER_DATA;
  if (userDataPath !== undefined) {
    args.push(`--user-data-dir=${userDataPath}`);
  }
  const electronApp = await electron.launch({
    args,
    executablePath: appInfo,
    timeout: 60_000,
    env: {
      ...process.env,
      ELECTRON_ENABLE_LOGGING: "true",
      NODE_ENV: "development",
    },
  });

  let resolveAppUrl: ((value: string) => void) | undefined = undefined;
  // oxlint-disable-next-line promise/avoid-new
  const appUrlPromise = new Promise<string>((resolve) => {
    resolveAppUrl = resolve;
  });
  const urlRegex = /Nuxt server url\s+(?<host>localhost:\d+)/u;
  const { stdout, stderr } = electronApp.process();
  if (!stdout || !stderr) {
    throw new Error("Electron app process has no stdout/stderr");
  }
  stdout.on("data", (data: Buffer) => {
    const line = data.toString();
    consola.info(`stdout: ${line}`);
    const match = urlRegex.exec(line);
    if (match && resolveAppUrl) {
      resolveAppUrl(`http://${match.groups?.host}`);
    }
  });
  stderr.on("data", (data: Buffer) => {
    consola.info(`stderr: ${data.toString()}`);
  });

  electronApp.on("close", () => {
    consola.info("electronApp close");
  });
  const firstWindow = await electronApp.firstWindow();
  const browserWindow = await electronApp.browserWindow(firstWindow);
  await browserWindow.evaluate(
    (window: BrowserWindow, { width, height }) => {
      window.unmaximize();
      window.setContentSize(width, height);
    },
    { width: PAGE_WIDTH, height: PAGE_HEIGHT },
  );
  const appUrl = await appUrlPromise;
  // The microservices start, and the app gets ready, only once the user is signed in
  await signInUnlessSignedIn(firstWindow, AUTO_SIGN_IN_TIMEOUT);
  await waitForAppReady(appUrl, WAIT_TIMES.desktop);
  // WaitForAppReady does not throw: fail here, not in a later test step, when the app never got ready
  await expect(firstWindow.getByTestId("layoutImportButton")).toBeEnabled({
    timeout: WAIT_TIMES.desktop,
  });

  return { electronApp, firstWindow };
}

export { runDesktopBuild };
