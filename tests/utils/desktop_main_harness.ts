// Node imports
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

// Third party imports
import type { ForkOptions } from "electron";

// Local imports
import { LOCAL_STATE_FILE } from "~~/utils/desktop_local_state";

const PROJECT_ROOT = path.resolve(import.meta.dirname, "..", "..");

// Chromium merges headers whose names only differ by case into one comma-joined value
function mergedHeader(headers: Record<string, string[]>, name: string): string {
  return Object.entries(headers)
    .filter(([headerName]) => headerName.toLowerCase() === name.toLowerCase())
    .flatMap(([, values]) => values)
    .join(", ");
}

// The environment a utilityProcess.fork call gave the forked process
function forkedEnv(
  forkCall: readonly [string, string[]?, ForkOptions?] | undefined,
): Record<string, unknown> {
  const env = forkCall?.[2]?.env;
  if (env === undefined) {
    return {};
  }
  return { ...env };
}

// A window the token record can follow, and what closes it
function fakeTokenWindow(id: number): {
  window: { webContents: { id: number }; once: (event: "closed", listener: () => void) => void };
  close: () => void;
} {
  const closedListeners: (() => void)[] = [];
  return {
    window: {
      webContents: { id },
      once: (_event, listener): void => {
        closedListeners.push(listener);
      },
    },
    close: (): void => {
      for (const listener of closedListeners) {
        listener();
      }
    },
  };
}

function setProcessValue(key: "execPath" | "platform" | "resourcesPath", value: string): void {
  Object.defineProperty(process, key, { value, configurable: true });
}

// A packaged Linux install in a temporary folder, with its own XDG data folder
function fakeLinuxInstall(): {
  tmpDir: string;
  dataHome: string;
  resourcesPath: string;
  restore: () => void;
} {
  const { platform, resourcesPath: originalResourcesPath, execPath } = process;
  const originalEnv = { ...process.env };
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "vease-icon-"));
  const dataHome = path.join(tmpDir, "data");
  const resourcesPath = path.join(tmpDir, "resources");
  const publicDir = path.join(resourcesPath, "web", "public");
  fs.mkdirSync(publicDir, { recursive: true });
  for (const icon of ["256x256.png", "favicon.ico"]) {
    fs.copyFileSync(path.join(PROJECT_ROOT, "public", icon), path.join(publicDir, icon));
  }
  setProcessValue("resourcesPath", resourcesPath);
  setProcessValue("platform", "linux");
  process.env.XDG_DATA_HOME = dataHome;
  delete process.env.APPIMAGE;
  delete process.env.APPDIR;
  return {
    tmpDir,
    dataHome,
    resourcesPath,
    restore: (): void => {
      setProcessValue("platform", platform);
      setProcessValue("resourcesPath", originalResourcesPath);
      setProcessValue("execPath", execPath);
      process.env = originalEnv;
      fs.rmSync(tmpDir, { recursive: true, force: true });
    },
  };
}

// What the AppImage runtime sets: the AppImage file and the folder it is mounted on
function setAppImageEnv(appImage: string, mountDir: string): void {
  fs.mkdirSync(mountDir, { recursive: true });
  process.env.APPIMAGE = appImage;
  process.env.APPDIR = mountDir;
}

function runFromAppImage(appImage: string, mountDir: string): void {
  setAppImageEnv(appImage, mountDir);
  // The executable path of a process has its symbolic links resolved
  setProcessValue("execPath", path.join(fs.realpathSync.native(mountDir), "vease"));
}

function desktopFile(dataHome: string): string {
  return path.join(dataHome, "applications", "vease.desktop");
}

function iconFile(dataHome: string): string {
  return (
    /^Icon=(?<icon>.*)$/mu.exec(fs.readFileSync(desktopFile(dataHome), "utf8"))?.groups?.icon ?? ""
  );
}

function localStateContent(encryptedKey?: string): string {
  const content: Record<string, unknown> = { browser: { enabled_labs_experiments: [] } };
  if (encryptedKey !== undefined) {
    content.os_crypt = { encrypted_key: encryptedKey };
  }
  return JSON.stringify(content);
}

function localStateFile(dataPath: string): string {
  return path.join(dataPath, LOCAL_STATE_FILE);
}

function loadResponse(): Response {
  return Response.json({
    response: { data: [{ id: "id", name: "name", geode_object_type: "BRep" }] },
  });
}

function projectResponse(filename = "scene.vease"): Response {
  return Response.json({ statusCode: 200, response: { project: filename } });
}

export {
  desktopFile,
  fakeLinuxInstall,
  fakeTokenWindow,
  forkedEnv,
  iconFile,
  loadResponse,
  localStateContent,
  localStateFile,
  mergedHeader,
  projectResponse,
  runFromAppImage,
  setAppImageEnv,
  setProcessValue,
};
