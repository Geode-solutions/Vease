import { afterEach, describe, expect, test, vi } from "vitest";
import type { readAppSettings, writeAppSettings } from "~~/utils/desktop_settings";
import type { BrowserWindow } from "electron";

vi.setConfig({ testTimeout: 10_000 });

type Handler = (...args: unknown[]) => unknown;

// Electron main-process code: "electron" and every module touching the disk or spawning a process
// Are mocked; the credentials module stays real.
const mocks = vi.hoisted(() => ({
  handlers: new Map<string, (...args: unknown[]) => unknown>(),
  envAtWindowCreation: undefined as Record<string, string | undefined> | undefined,
  appListeners: new Map<string, Handler>(),
  windowCreated: false,
  serverCleanup: vi.fn<() => Promise<void>>(),
  quit: vi.fn<() => void>(),
  cleanupBackend: vi.fn<() => Promise<void>>(),
  // The token createNewWindow gave each window's server, by webContents id
  windowTokens: new Map([
    [1, "first-window-token"],
    [2, "second-window-token"],
  ]),
}));

/* oxlint-disable eslint/id-length -- `on` is Electron's own API */
vi.mock(import("electron"), () => {
  const mocked = {
    app: {
      whenReady: vi.fn<() => Promise<void>>().mockResolvedValue(undefined),
      on: vi.fn<(event: string, listener: Handler) => void>((event, listener) => {
        mocks.appListeners.set(event, listener);
      }),
      quit: mocks.quit,
      isPackaged: false,
    },
    ipcMain: {
      handle: vi.fn<(channel: string, listener: Handler) => void>((channel, listener) => {
        mocks.handlers.set(channel, listener);
      }),
      on: vi.fn<(channel: string, listener: Handler) => void>(),
    },
    safeStorage: {
      isEncryptionAvailable: vi.fn<() => boolean>().mockReturnValue(false),
      encryptString: vi.fn<(value: string) => Buffer>(),
      decryptString: vi.fn<(buffer: Buffer) => string>(),
    },
  };
  // oxlint-disable-next-line no-unsafe-type-assertion -- electron mock can't reproduce the full CrossProcessExports shape
  return mocked as unknown as typeof Electron.CrossProcessExports;
});
/* oxlint-enable eslint/id-length */

vi.mock(import("~~/utils/desktop"), async (importOriginal) => {
  const actual = await importOriginal();
  // oxlint-disable-next-line no-unsafe-type-assertion -- the window is never used
  const window = Object.create(null) as BrowserWindow;
  return {
    ...actual,
    parseArgs: vi.fn<typeof actual.parseArgs>(() => ({ flags: [], files: [], raw: [] })),
    // oxlint-disable-next-line eslint/require-await
    createNewWindow: vi.fn<typeof actual.createNewWindow>(async () => {
      mocks.envAtWindowCreation = { ...process.env };
      mocks.windowCreated = true;
      return {
        window,
        baseUrl: "http://localhost:1",
        cleanup: mocks.serverCleanup,
        token: "first-window-token",
      };
    }),
    windowMicroservicesToken: vi.fn<typeof actual.windowMicroservicesToken>((webContentsId) =>
      mocks.windowTokens.get(webContentsId),
    ),
  };
});

vi.mock(import("~~/utils/desktop_user_data"), () => ({ userDataPath: "/fake/userData" }));
vi.mock(import("~~/utils/desktop_session_data"), () => ({
  isolateInstanceSessionData: vi.fn<() => void>(),
  persistInstanceLocalState: vi.fn<() => void>(),
}));
vi.mock(import("~~/utils/desktop_settings"), () => ({
  readAppSettings: vi.fn<typeof readAppSettings>(),
  writeAppSettings: vi.fn<typeof writeAppSettings>(),
}));
vi.mock(import("~~/utils/launch_files"), () => ({
  loadLaunchFiles: vi.fn<() => Promise<void>>(),
}));
vi.mock(import("~~/utils/desktop_icon"), () => ({
  registerLinuxDesktopEntry: vi.fn<() => Promise<void>>(),
}));
vi.mock(import("~~/electron/updater"), () => ({ initUpdater: vi.fn<() => void>() }));
vi.mock(import("@geode/opengeodeweb-front/server/utils/cleanup.js"), () => ({
  cleanupBackend: mocks.cleanupBackend,
}));

describe("the Electron main process", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    // Each test imports a fresh main process: its quit state must not carry over
    vi.resetModules();
  });

  test("logs in from $VEASE_EMAIL and $VEASE_PASSWORD, which no process it starts inherits", async () => {
    vi.stubEnv("VEASE_EMAIL", "env@b.com");
    vi.stubEnv("VEASE_PASSWORD", "env-pw");
    const { createNewWindow } = await import("~~/utils/desktop");

    await import("~~/electron/main");
    await vi.waitFor(() => {
      expect(createNewWindow).toHaveBeenCalledWith();
    });

    expect(mocks.envAtWindowCreation).not.toHaveProperty("VEASE_EMAIL");
    expect(mocks.envAtWindowCreation).not.toHaveProperty("VEASE_PASSWORD");

    const getCredentials = mocks.handlers.get("get_credentials");

    expect(getCredentials?.()).toStrictEqual({
      success: true,
      credentials: { email: "env@b.com", password: "env-pw" },
    });

    // A logout forgets them
    mocks.handlers.get("delete_credentials")?.();

    expect(getCredentials?.()).toStrictEqual({ success: true, credentials: undefined });
  });

  test("quits only once the server has stopped", async () => {
    await import("~~/electron/main");
    await vi.waitFor(() => {
      expect(mocks.windowCreated).toBe(true);
    });
    const { promise: serverStopped, resolve: stopServer } = Promise.withResolvers<undefined>();
    mocks.serverCleanup.mockReturnValue(serverStopped);

    mocks.appListeners.get("before-quit")?.({ preventDefault: vi.fn<() => void>() });
    await vi.waitFor(() => {
      expect(mocks.serverCleanup).toHaveBeenCalledWith();
    });

    expect(mocks.quit).not.toHaveBeenCalled();

    stopServer(undefined);
    await vi.waitFor(() => {
      expect(mocks.quit).toHaveBeenCalledWith();
    });
  });

  test("cleanup kills the microservices with the token of the window that sent the project folder", async () => {
    await import("~~/electron/main");
    const projectFolderPath = mocks.handlers.get("project_folder_path");
    projectFolderPath?.({ sender: { id: 2 } }, { projectFolderPath: "/tmp/vease/project" });

    mocks.appListeners.get("before-quit")?.({ preventDefault: vi.fn<() => void>() });

    await vi.waitFor(() => {
      expect(mocks.cleanupBackend).toHaveBeenCalledWith(
        "/tmp/vease/project",
        "second-window-token",
      );
    });
  });
});
