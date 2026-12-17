// Node imports
import fs from "node:fs";
import path from "node:path";

// Third party imports
import { type ElectronApplication, _electron as electron, errors } from "playwright";
import { type Page, expect } from "@playwright/test";
import type { BrowserWindow } from "electron";
import { consola } from "consola";

// Local imports
import { LOCALE, MILLISECONDS, PAGE_HEIGHT, PAGE_WIDTH, WAIT_TIMES } from "./navigate_config";
import { LOCAL_STATE_FILE, hasEncryptionKey } from "@vease_utils/desktop_local_state";
import { desktopSessionPath, hasSavedDesktopSession } from "./navigate_desktop_session";
import { findAppExecutable } from "./navigate_executable";
import { getUserCredentials } from "./navigate_sign_in";
import { waitForAppReady } from "./navigate_ready";

// Constants
// Once auto-login finishes, the app gets the app ready wait then the Import button wait to load
const LOAD_WAITS = 2;
const AUTO_SIGN_IN_TIMEOUT = LOAD_WAITS * WAIT_TIMES.desktop;

function buildDesktopEnv(restoreSession: boolean): Record<string, string> {
  const env: Record<string, string> = {};
  for (const [key, value] of Object.entries(process.env)) {
    // Never forward GEODE_USER_* into Electron, Nitro, or the microservices
    if (value !== undefined && key !== "GEODE_USER_EMAIL" && key !== "GEODE_USER_PASSWORD") {
      env[key] = value;
    }
  }
  env.ELECTRON_ENABLE_LOGGING = "true";
  env.NODE_ENV = "development";
  if (restoreSession) {
    // Electron main's takeEnvE2ESession() reads and deletes this before starting Nitro or the renderer
    env.VEASE_E2E_SESSION_FILE = desktopSessionPath();
    return env;
  }
  const { email, password } = getUserCredentials();
  const userDataPath = process.env.VEASE_E2E_USER_DATA;
  // On Windows, credentials.dat cannot be decrypted unless Local State already holds the key
  const hasSavedCredentials =
    userDataPath !== undefined &&
    fs.existsSync(path.join(userDataPath, "credentials.dat")) &&
    (process.platform !== "win32" || hasEncryptionKey(path.join(userDataPath, LOCAL_STATE_FILE)));
  if (!hasSavedCredentials) {
    // Electron main's takeEnvCredentials() consumes and deletes these before starting Nitro or the renderer
    env.VEASE_EMAIL = email;
    env.VEASE_PASSWORD = password;
  }
  return env;
}

// Electron signs in via $VEASE_EMAIL/$VEASE_PASSWORD or credentials.dat so no password ever enters the DOM
async function waitForAutoLogin(firstWindow: Page): Promise<void> {
  const loginForm = firstWindow.getByTestId("eMailInput");
  const loadedApp = firstWindow.locator('[data-testid="layoutImportButton"]:enabled');
  try {
    await loginForm
      .or(loadedApp)
      .first()
      .waitFor({ state: "visible", timeout: AUTO_SIGN_IN_TIMEOUT });
  } catch (error) {
    if (!(error instanceof errors.TimeoutError)) {
      throw error;
    }
    if (await firstWindow.getByTestId("termsScreen").isVisible()) {
      throw new Error(
        "Terms of use not accepted: accept the version in force once with the e2e user",
        { cause: error },
      );
    }
    throw new Error(
      `Desktop app did not sign in or become ready within ${AUTO_SIGN_IN_TIMEOUT / MILLISECONDS} seconds`,
      { cause: error },
    );
  }
  if (await loginForm.isVisible()) {
    throw new Error("Desktop auto-login failed: check GEODE_USER_EMAIL and GEODE_USER_PASSWORD");
  }
}

async function runDesktopBuild(options: { useSavedSession?: boolean } = {}): Promise<{
  electronApp: ElectronApplication;
  firstWindow: Page;
}> {
  // Set the CI environment variable to true before building the child env
  //oxlint-disable-next-line id-length
  process.env.CI = "e2e";
  const restoreSession = (options.useSavedSession ?? true) && hasSavedDesktopSession();
  const env = buildDesktopEnv(restoreSession);
  // Find the latest build in the out directory
  const appInfo = findAppExecutable();
  consola.debug({ appInfo });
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
    env,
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
  await waitForAutoLogin(firstWindow);
  await waitForAppReady(appUrl, WAIT_TIMES.desktop);
  // WaitForAppReady does not throw: fail here, not in a later test step, when the app never got ready
  await expect(firstWindow.getByTestId("layoutImportButton")).toBeEnabled({
    timeout: WAIT_TIMES.desktop,
  });

  return { electronApp, firstWindow };
}

export { runDesktopBuild };
