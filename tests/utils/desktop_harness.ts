// Node imports
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

// Local imports
import { LOCAL_STATE_FILE } from "~~/utils/desktop_local_state";

// Helpers of the electron main process utils tests

function localStateContent(encryptedKey?: string): string {
  const content: Record<string, unknown> = { browser: { enabled_labs_experiments: [] } };
  if (encryptedKey !== undefined) {
    content.os_crypt = { encrypted_key: encryptedKey };
  }
  return JSON.stringify(content);
}

// The Local State file of an Electron data folder
function localStatePath(dataPath: string): string {
  return path.join(dataPath, LOCAL_STATE_FILE);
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

// Chromium merges headers whose names only differ by case into one comma-joined value
function mergedHeader(headers: Record<string, string[]>, name: string): string {
  return Object.entries(headers)
    .filter(([headerName]) => headerName.toLowerCase() === name.toLowerCase())
    .flatMap(([, values]) => values)
    .join(", ");
}

function loadResponse(): Response {
  return Response.json({
    response: { data: [{ id: "id", name: "name", geode_object_type: "BRep" }] },
  });
}

// Runs the vease wrapper packed in appOutDir and returns the arguments it passed on
function runVease(appOutDir: string, ...args: string[]): string[] {
  return execFileSync(path.join(appOutDir, "vease"), args, { encoding: "utf8" }).trim().split("\n");
}

export {
  desktopFile,
  iconFile,
  loadResponse,
  localStateContent,
  localStatePath,
  mergedHeader,
  runVease,
  setProcessValue,
};
