// Node imports
import fs from "node:fs";
import path from "node:path";

// Third party imports
import type { ForkOptions } from "electron";

// Local imports
import { LOCAL_STATE_FILE } from "~~/utils/desktop_local_state";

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
  fakeTokenWindow,
  forkedEnv,
  iconFile,
  loadResponse,
  localStateContent,
  localStateFile,
  mergedHeader,
  projectResponse,
  setProcessValue,
};
