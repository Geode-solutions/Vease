// Node imports
import fs from "node:fs";
import path from "node:path";

// Third party imports
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

// Local imports
import { desktopEntryContent, registerLinuxDesktopEntry } from "~~/utils/desktop_icon";
import {
  desktopFile,
  fakeLinuxInstall,
  iconFile,
  runFromAppImage,
  setAppImageEnv,
  setProcessValue,
} from "@vease_tests/utils/desktop_main_harness";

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

describe("launcher entry of a portable Linux install", () => {
  let install: ReturnType<typeof fakeLinuxInstall> | undefined = undefined;
  let tmpDir = "";
  let dataHome = "";

  beforeEach(() => {
    install = fakeLinuxInstall();
    ({ tmpDir, dataHome } = install);
  });

  afterEach(() => {
    install?.restore();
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
    runFromAppImage(appImage, path.join(tmpDir, "mount"));
    await registerLinuxDesktopEntry();
    const appImageEntry = fs.readFileSync(desktopFile(dataHome), "utf8");
    delete process.env.APPIMAGE;
    delete process.env.APPDIR;
    setProcessValue("execPath", "/opt/Vease/vease");
    await registerLinuxDesktopEntry();

    expect(fs.readFileSync(desktopFile(dataHome), "utf8")).toBe(appImageEntry);
  });

  test("replaces the entry of a deleted AppImage when a portable install runs", async () => {
    runFromAppImage(path.join(tmpDir, "deleted.AppImage"), path.join(tmpDir, "mount"));
    await registerLinuxDesktopEntry();
    delete process.env.APPIMAGE;
    delete process.env.APPDIR;
    setProcessValue("execPath", "/opt/Vease/vease");
    await registerLinuxDesktopEntry();

    expect(fs.readFileSync(desktopFile(dataHome), "utf8")).toContain('Exec="/opt/Vease/vease" %U');
  });

  test("ignores the AppImage of the program a portable install is started from", async () => {
    // Such as the terminal of an editor that is an AppImage: child processes inherit its variables
    const editor = path.join(tmpDir, "editor.AppImage");
    fs.writeFileSync(editor, "");
    setAppImageEnv(editor, path.join(tmpDir, "mount"));
    setProcessValue("execPath", "/opt/Vease/vease");
    await registerLinuxDesktopEntry();

    expect(fs.readFileSync(desktopFile(dataHome), "utf8")).toContain('Exec="/opt/Vease/vease" %U');
  });

  test("recognizes an AppImage mounted through a symbolic link", async () => {
    const realDir = path.join(tmpDir, "real");
    fs.mkdirSync(realDir);
    const link = path.join(tmpDir, "link");
    fs.symlinkSync(realDir, link, "junction");
    runFromAppImage("/apps/Vease.AppImage", path.join(link, "mount"));
    await registerLinuxDesktopEntry();

    expect(fs.readFileSync(desktopFile(dataHome), "utf8")).toContain(
      'Exec="/apps/Vease.AppImage" --no-sandbox %U',
    );
  });
});
