// Node imports
import fs from "node:fs";
import path from "node:path";

// Third party imports
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { AppUpdater } from "electron-updater";

// Local imports
import {
  fakeLinuxInstall,
  runFromAppImage,
  setAppImageEnv,
  setProcessValue,
} from "@vease_tests/utils/desktop_main_harness";
import type { resolveTargetTag } from "~~/electron/updater_releases";

vi.setConfig({ testTimeout: 10_000 });

type Handler = (...args: unknown[]) => unknown;

const UNSUPPORTED = {
  channel: "master",
  pinnedVersion: undefined,
  status: {
    state: "unsupported",
    message: "Updates are only supported for the AppImage build",
  },
};

const mocks = vi.hoisted(() => ({
  handlers: new Map<string, (...args: unknown[]) => unknown>(),
  userData: "",
  checkForUpdates: vi.fn<() => Promise<void>>(),
}));

// Electron can't be imported outside an Electron process: only the members used are mocked
vi.mock(import("electron"), () => {
  const mocked = {
    app: {
      isPackaged: true,
      getVersion: (): string => "1.0.0",
      getPath: (): string => mocks.userData,
    },
    BrowserWindow: { getAllWindows: (): unknown[] => [] },
    ipcMain: {
      handle: (channel: string, listener: Handler): void => {
        mocks.handlers.set(channel, listener);
      },
    },
  };
  // oxlint-disable-next-line no-unsafe-type-assertion -- electron mock can't reproduce the full CrossProcessExports shape
  return mocked as unknown as typeof Electron.CrossProcessExports;
});

/* oxlint-disable eslint/id-length -- `on` is electron-updater's own API */
vi.mock(import("electron-updater"), () => {
  const mocked = {
    on: vi.fn<(event: string, listener: Handler) => void>(),
    setFeedURL: vi.fn<(options: unknown) => void>(),
    checkForUpdates: mocks.checkForUpdates,
  };
  // oxlint-disable-next-line no-unsafe-type-assertion -- only the members used are mocked
  return { autoUpdater: mocked as unknown as AppUpdater };
});
/* oxlint-enable eslint/id-length */

// The target release is looked up on GitHub
vi.mock(import("~~/electron/updater_releases"), async (importOriginal) => ({
  ...(await importOriginal()),
  resolveTargetTag: vi.fn<typeof resolveTargetTag>().mockResolvedValue("v1.0.1"),
}));

async function startUpdater(): Promise<void> {
  const { initUpdater } = await import("~~/electron/updater");
  initUpdater({ autoCheck: true, beforeInstall: vi.fn<() => Promise<void>>() });
}

function updaterState(): unknown {
  return mocks.handlers.get("updater_get_state")?.();
}

// The state at startup, then after the user asks for a check
async function statesAtStartupAndCheck(): Promise<unknown[]> {
  await startUpdater();
  const startupState = updaterState();
  await mocks.handlers.get("updater_check")?.();
  return [startupState, updaterState()];
}

describe("the updater on Linux", () => {
  let install: ReturnType<typeof fakeLinuxInstall> | undefined = undefined;
  let tmpDir = "";

  beforeEach(() => {
    install = fakeLinuxInstall();
    ({ tmpDir } = install);
    mocks.userData = tmpDir;
  });

  afterEach(() => {
    install?.restore();
    mocks.handlers.clear();
    mocks.checkForUpdates.mockClear();
    // Each test imports a fresh updater: its status must not carry over
    vi.resetModules();
  });

  test("does not update the AppImage of the program a portable install is started from", async () => {
    setAppImageEnv(path.join(tmpDir, "editor.AppImage"), path.join(tmpDir, "mount"));
    setProcessValue("execPath", "/opt/Vease/vease");

    await expect(statesAtStartupAndCheck()).resolves.toStrictEqual([UNSUPPORTED, UNSUPPORTED]);
    expect(mocks.checkForUpdates).not.toHaveBeenCalled();
  });

  test.each([
    { mountFolder: "unset", env: {} },
    { mountFolder: "deleted", env: { APPDIR: "/deleted/mount" } },
  ])(
    "does not update from an APPIMAGE without its mount folder ($mountFolder)",
    async ({ env }) => {
      Object.assign(process.env, { APPIMAGE: "/apps/editor.AppImage", ...env });
      setProcessValue("execPath", "/opt/Vease/vease");

      await expect(statesAtStartupAndCheck()).resolves.toStrictEqual([UNSUPPORTED, UNSUPPORTED]);
      expect(mocks.checkForUpdates).not.toHaveBeenCalled();
    },
  );

  test("does not take a folder next to the mount folder for the mount folder", async () => {
    setAppImageEnv(path.join(tmpDir, "editor.AppImage"), path.join(tmpDir, "mount"));
    setProcessValue("execPath", path.join(fs.realpathSync.native(tmpDir), "mount-other", "vease"));

    await expect(statesAtStartupAndCheck()).resolves.toStrictEqual([UNSUPPORTED, UNSUPPORTED]);
    expect(mocks.checkForUpdates).not.toHaveBeenCalled();
  });

  test("updates the AppImage it runs from", async () => {
    runFromAppImage(path.join(tmpDir, "Vease.AppImage"), path.join(tmpDir, "mount"));
    await startUpdater();
    await vi.waitFor(() => {
      expect(mocks.checkForUpdates).toHaveBeenCalledWith();
    });

    expect(updaterState()).not.toHaveProperty("status.state", "unsupported");
  });
});
