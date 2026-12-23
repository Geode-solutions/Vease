// Node imports
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

// Third party imports
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

// Local imports
import { desktopEntryContent, registerLinuxDesktopEntry } from "~~/utils/desktop_icon";
import { desktopFile, iconFile, setProcessValue } from "@vease_tests/utils/desktop_main_harness";

vi.setConfig({ testTimeout: 10_000 });

// Electron can't be imported outside an Electron process: only the members used are mocked
vi.mock(import("electron"), () => {
  const mocked = { app: { isPackaged: true } };
  // oxlint-disable-next-line no-unsafe-type-assertion -- electron mock can't reproduce the full CrossProcessExports shape
  return mocked as unknown as typeof Electron.CrossProcessExports;
});

// Keeps update-desktop-database from writing into the temp folder while it is removed
vi.mock(import("node:child_process"), async (importOriginal) => {
  const actual = await importOriginal();
  // A child process that never exits: the refresh is fire-and-forget
  const spawn = vi.fn<() => EventTarget>(() => new EventTarget());
  const mocked = { ...actual, spawn, default: { ...actual, spawn } };
  // oxlint-disable-next-line no-unsafe-type-assertion -- mock only replaces spawn, not its overload set
  return mocked as unknown as typeof actual;
});

const originalPlatform = process.platform;
const originalResourcesPath = process.resourcesPath;
const originalExecPath = process.execPath;
const originalEnv = { ...process.env };

describe("launcher entry of a portable Linux install", () => {
  let tmpDir = "";
  let dataHome = "";

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "vease-icon-"));
    dataHome = path.join(tmpDir, "data");
    const publicDir = path.join(tmpDir, "web", "public");
    fs.mkdirSync(publicDir, { recursive: true });
    fs.writeFileSync(path.join(publicDir, "256x256.png"), "logo");
    setProcessValue("resourcesPath", tmpDir);
    setProcessValue("platform", "linux");
    process.env.XDG_DATA_HOME = dataHome;
    delete process.env.APPIMAGE;
  });

  afterEach(() => {
    setProcessValue("platform", originalPlatform);
    setProcessValue("resourcesPath", originalResourcesPath);
    setProcessValue("execPath", originalExecPath);
    process.env = { ...originalEnv };
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  test("launches the no-sandbox wrapper of a portable install, not its binary", async () => {
    const wrapper = path.join(tmpDir, "vease");
    fs.writeFileSync(wrapper, "");
    setProcessValue("execPath", `${wrapper}.bin`);
    await registerLinuxDesktopEntry();

    expect(fs.readFileSync(desktopFile(dataHome), "utf8")).toContain(
      desktopEntryContent({ execPath: wrapper, iconPath: iconFile(dataHome), isAppImage: false }),
    );
  });

  test("keeps the entry of an existing AppImage when a portable install runs", async () => {
    // Characters escaped in the entry must not hide the AppImage
    const appImage = path.join(tmpDir, "100% $v.AppImage");
    fs.writeFileSync(appImage, "");
    process.env.APPIMAGE = appImage;
    await registerLinuxDesktopEntry();
    const appImageEntry = fs.readFileSync(desktopFile(dataHome), "utf8");
    delete process.env.APPIMAGE;
    setProcessValue("execPath", "/opt/Vease/vease");
    await registerLinuxDesktopEntry();

    expect(fs.readFileSync(desktopFile(dataHome), "utf8")).toBe(appImageEntry);
  });

  test("replaces the entry of a deleted AppImage when a portable install runs", async () => {
    process.env.APPIMAGE = path.join(tmpDir, "deleted.AppImage");
    await registerLinuxDesktopEntry();
    delete process.env.APPIMAGE;
    setProcessValue("execPath", "/opt/Vease/vease");
    await registerLinuxDesktopEntry();

    expect(fs.readFileSync(desktopFile(dataHome), "utf8")).toContain('Exec="/opt/Vease/vease" %U');
  });
});
