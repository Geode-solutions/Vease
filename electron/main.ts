// Standard library imports

// Third party imports
import { app, ipcMain } from "electron";
import { cleanupBackend } from "@geode/opengeodeweb-front/server/utils/cleanup.js";
import { consola } from "consola";

// Local imports
import {
  createNewWindow,
  deleteCredentials,
  getCredentials,
  parseArgs,
  rejectCredentials,
  saveCredentials,
  takeEnvCredentials,
  windowMicroservicesToken,
  // oxlint-disable-next-line import/no-relative-parent-imports
} from "../utils/desktop";
import {
  isolateInstanceSessionData,
  persistInstanceLocalState,
  // oxlint-disable-next-line import/no-relative-parent-imports
} from "../utils/desktop_session_data";
import { initUpdater } from "./updater";
// oxlint-disable-next-line import/no-relative-parent-imports
import { readAppSettings, writeAppSettings } from "../utils/desktop_settings";
// oxlint-disable-next-line import/no-relative-parent-imports
import { userDataPath } from "../utils/desktop_user_data";
// oxlint-disable-next-line import/no-relative-parent-imports
import { loadLaunchFiles } from "../utils/launch_files";
// oxlint-disable-next-line import/no-relative-parent-imports
import { consumeE2ESession, takeEnvE2ESession } from "../utils/desktop_e2e_session";
// oxlint-disable-next-line import/no-relative-parent-imports
import { registerLinuxDesktopEntry } from "../utils/desktop_icon";

// First thing: Nitro and every process it starts must not inherit $VEASE_EMAIL, $VEASE_PASSWORD, or E2E session files
takeEnvCredentials();
takeEnvE2ESession();
const appArgs = parseArgs();
consola.info(`App launched with args: ${JSON.stringify(appArgs)}`);
isolateInstanceSessionData();

process.env.ELECTRON_DISABLE_SECURITY_WARNINGS = "true";
let serverCleanup: (() => void | Promise<void>) | undefined = undefined;
let projectFolderPath = "";
// The token of the server of the window that sent projectFolderPath: its microservices only obey it
let microservicesToken = "";

ipcMain.handle("new_window", () => {
  void createNewWindow();
});

ipcMain.handle("project_folder_path", (event, args: { projectFolderPath: string }) => {
  ({ projectFolderPath } = args);
  microservicesToken = windowMicroservicesToken(event.sender.id) ?? "";
  consola.info(`[Electron] Updated projectFolderPath: ${projectFolderPath}`);
});

ipcMain.handle("save_credentials", (_event, args: { email: string; password: string }) => {
  const { email, password } = args;
  const result = saveCredentials(email, password);
  if (result.success) {
    persistInstanceLocalState();
  }
  return result;
});

ipcMain.handle("get_credentials", () => {
  consola.info("Getting credentials");
  const credentials = getCredentials();
  return credentials;
});

ipcMain.handle("delete_credentials", () => {
  consola.info("Deleting credentials");
  return deleteCredentials();
});

ipcMain.handle("reject_credentials", () => {
  consola.info("Rejecting refused credentials");
  return rejectCredentials();
});

// Synchronous: the preload reads the settings before the page renders (no theme flash)
ipcMain.on("app_settings_read", (event) => {
  event.returnValue = readAppSettings(userDataPath);
});

ipcMain.on("e2e_session_read", (event) => {
  event.returnValue = consumeE2ESession();
});

ipcMain.handle("app_settings_write", (_event, settings: unknown) =>
  writeAppSettings(userDataPath, settings),
);

// oxlint-disable promise/always-return, promise/prefer-await-to-then, promise/catch-or-return, unicorn/prefer-top-level-await
void app.whenReady().then(async () => {
  void registerLinuxDesktopEntry();
  const { cleanup, baseUrl } = await createNewWindow();
  serverCleanup = cleanup;
  if (appArgs.files.length > 0) {
    void loadLaunchFiles(baseUrl, appArgs.files);
  }
});

let cleaned = false;

async function clean_up(): Promise<void> {
  consola.info("Shutting down microservices");
  // Always explicit: without it, cleanupBackend would use a token of this process, unknown to the microservices
  await cleanupBackend(projectFolderPath, microservicesToken);
  // Awaited: Vease must not quit, nor an update start installing, while the server stops the microservices
  await serverCleanup?.();
  cleaned = true;
  consola.info("end clean");
}

initUpdater({ autoCheck: !appArgs.flags.includes("--no-update"), beforeInstall: clean_up });

app.on("before-quit", (event) => {
  if (!cleaned) {
    event.preventDefault();
    void (async (): Promise<void> => {
      try {
        await clean_up();
        app.quit();
      } catch (error) {
        consola.error("Cleanup failed", error);
        // oxlint-disable-next-line no-process-exit
        process.exit(1);
      }
    })();
  }
});

app.on("window-all-closed", () => {
  consola.info("All windows are closed");
  app.quit();
});

app.on("quit", () => {
  consola.info("Quitting Vease...");
});
