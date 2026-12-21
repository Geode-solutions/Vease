import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { deleteCredentials, getCredentials, parseArgs, saveCredentials } from "~~/utils/desktop";
import { forkedEnv, setProcessValue } from "@vease_tests/utils/desktop_main_harness";
import { MICROSERVICES_TOKEN_ENV } from "@geode/opengeodeweb-front/server/utils/microservices_token.js";
import type { PassThrough } from "node:stream";
import { createServer } from "~~/utils/desktop_server";

vi.setConfig({ testTimeout: 10_000 });

const { FAKE_PORT } = vi.hoisted(() => ({ FAKE_PORT: 4000 }));

// This file is Electron main-process code, not part of the Nuxt app
// Boundary. Outside a real Electron process, `require("electron")` resolves
// To a path string rather than the API object, and the module also reads
// App.getPath(...) at import time, so "electron" must be fully mocked before
// The module under test is ever imported.
const electronMocks = vi.hoisted(() => ({
  getPath: vi.fn<() => string>().mockReturnValue("/fake/userData"),
  setPath: vi.fn<(name: string, path: string) => void>(),
  isPackaged: false,
  isEncryptionAvailable: vi.fn<() => boolean>().mockReturnValue(true),
  encryptString: vi.fn<(value: string) => Buffer>((value) => Buffer.from(`encrypted:${value}`)),
  decryptString: vi.fn<(buffer: Buffer) => string>((buffer) =>
    buffer.toString("utf8").replace(/^encrypted:/u, ""),
  ),
  fork: vi.fn<
    (
      modulePath: string,
      args?: string[],
      options?: Electron.ForkOptions,
    ) => { stdout: PassThrough; stderr: PassThrough }
  >(),
}));

const fsMocks = vi.hoisted(() => ({
  existsSync: vi.fn<(path: string) => boolean>(),
  writeFileSync: vi.fn<(path: string, data: Buffer) => void>(),
  readFileSync: vi.fn<(path: string) => Buffer>(),
  unlinkSync: vi.fn<(path: string) => void>(),
}));

vi.mock(import("electron"), async () => {
  const { PassThrough } = await import("node:stream");
  // Only the output streams of the server process are read
  electronMocks.fork.mockReturnValue({ stdout: new PassThrough(), stderr: new PassThrough() });
  const mocked = {
    app: {
      getPath: electronMocks.getPath,
      setPath: electronMocks.setPath,
      get isPackaged(): boolean {
        return electronMocks.isPackaged;
      },
    },
    safeStorage: {
      isEncryptionAvailable: electronMocks.isEncryptionAvailable,
      encryptString: electronMocks.encryptString,
      decryptString: electronMocks.decryptString,
    },
    shell: { openExternal: vi.fn<(url: string) => Promise<void>>() },
    BrowserWindow: vi.fn<new () => unknown>(),
    utilityProcess: { fork: electronMocks.fork },
  };
  // Electron can't be imported for real outside an Electron process (see comment
  // Above); the mock only implements the members this codebase uses, not the
  // Full CrossProcessExports shape.
  // oxlint-disable-next-line no-unsafe-type-assertion -- electron mock can't reproduce the full CrossProcessExports shape
  return mocked as unknown as typeof Electron.CrossProcessExports;
});

vi.mock(import("node:fs"), async (importOriginal) => {
  const actual = await importOriginal();
  const mocked = { ...actual, ...fsMocks, default: { ...actual, ...fsMocks } };
  // Node:fs's full type has many more members than this codebase's fs mocks implement.
  // oxlint-disable-next-line no-unsafe-type-assertion -- mock only implements the members this codebase calls, not node:fs's full overload set
  return mocked as unknown as typeof actual;
});

vi.mock(import("@geode/opengeodeweb-front/server/utils/scripts.js"), () => ({
  getAvailablePort: vi.fn<() => Promise<number>>().mockResolvedValue(FAKE_PORT),
}));

vi.mock(import("@geode/opengeodeweb-front/shared/scripts.js"), () => ({
  setAppBaseUrl: vi.fn<(baseUrl: string) => Promise<void>>().mockResolvedValue(undefined),
}));

describe("desktop (electron main process) utils", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("saveCredentials()", () => {
    test("encrypts and writes credentials when encryption is available", () => {
      electronMocks.isEncryptionAvailable.mockReturnValue(true);

      const result = saveCredentials("user@example.com", "hunter2");

      expect(result).toStrictEqual({ success: true });
      expect(fsMocks.writeFileSync).toHaveBeenCalledWith(
        expect.stringContaining("credentials.dat"),
        expect.anything(),
      );
      expect(electronMocks.encryptString).toHaveBeenCalledWith(
        JSON.stringify({ email: "user@example.com", password: "hunter2" }),
      );
    });

    test("fails without writing when encryption is unavailable", () => {
      electronMocks.isEncryptionAvailable.mockReturnValue(false);

      const result = saveCredentials("user@example.com", "hunter2");

      expect(result).toStrictEqual({ success: false, error: "Encryption not available" });
      expect(fsMocks.writeFileSync).not.toHaveBeenCalled();
    });

    test("returns an error result if writing to disk throws", () => {
      electronMocks.isEncryptionAvailable.mockReturnValue(true);
      fsMocks.writeFileSync.mockImplementation(() => {
        throw new Error("disk full");
      });

      const result = saveCredentials("user@example.com", "hunter2");

      expect(result).toStrictEqual({ success: false, error: "disk full" });
    });
  });

  describe("getCredentials()", () => {
    test("returns success with no credentials when the file does not exist", () => {
      fsMocks.existsSync.mockReturnValue(false);

      const result = getCredentials();

      expect(result).toStrictEqual({ success: true, credentials: undefined });
      expect(fsMocks.readFileSync).not.toHaveBeenCalled();
    });

    test("decrypts and returns stored credentials", () => {
      fsMocks.existsSync.mockReturnValue(true);
      fsMocks.readFileSync.mockReturnValue(
        Buffer.from(`encrypted:${JSON.stringify({ email: "a@b.com", password: "pw" })}`),
      );

      const result = getCredentials();

      expect(result).toStrictEqual({
        success: true,
        credentials: { email: "a@b.com", password: "pw" },
      });
    });

    test("reports corrupted credentials when the decrypted payload has the wrong shape", () => {
      fsMocks.existsSync.mockReturnValue(true);
      fsMocks.readFileSync.mockReturnValue(Buffer.from(`encrypted:${JSON.stringify({ foo: 1 })}`));

      const result = getCredentials();

      expect(result).toStrictEqual({ success: false, error: "Stored credentials are corrupted" });
    });

    test("returns an error result if reading from disk throws", () => {
      fsMocks.existsSync.mockReturnValue(true);
      fsMocks.readFileSync.mockImplementation(() => {
        throw new Error("permission denied");
      });

      const result = getCredentials();

      expect(result).toStrictEqual({ success: false, error: "permission denied" });
    });
  });

  describe("deleteCredentials()", () => {
    test("removes the credentials file when it exists", () => {
      fsMocks.existsSync.mockReturnValue(true);

      const result = deleteCredentials();

      expect(result).toStrictEqual({ success: true });
      expect(fsMocks.unlinkSync).toHaveBeenCalledWith(expect.stringContaining("credentials.dat"));
    });

    test("is a no-op success when there is nothing to delete", () => {
      fsMocks.existsSync.mockReturnValue(false);

      const result = deleteCredentials();

      expect(result).toStrictEqual({ success: true });
      expect(fsMocks.unlinkSync).not.toHaveBeenCalled();
    });

    test("returns an error result if deleting throws", () => {
      fsMocks.existsSync.mockReturnValue(true);
      fsMocks.unlinkSync.mockImplementation(() => {
        throw new Error("busy");
      });

      const result = deleteCredentials();

      expect(result).toStrictEqual({ success: false, error: "busy" });
    });
  });

  describe("createServer()", () => {
    const originalResourcesPath = process.resourcesPath;

    beforeEach(() => {
      setProcessValue("resourcesPath", "/fake/resources");
    });

    afterEach(() => {
      setProcessValue("resourcesPath", originalResourcesPath);
    });

    test("createServer passes a fresh token per call", async () => {
      const first = await createServer();
      const second = await createServer();

      const forkCalls = electronMocks.fork.mock.calls;
      const firstToken = forkedEnv(forkCalls[0])[MICROSERVICES_TOKEN_ENV];
      const secondToken = forkedEnv(forkCalls[1])[MICROSERVICES_TOKEN_ENV];

      expect(firstToken).toMatch(/^[\w-]{43}$/u);
      expect(secondToken).toMatch(/^[\w-]{43}$/u);
      expect(firstToken).not.toBe(secondToken);
      expect(first.token).toBe(firstToken);
      expect(second.token).toBe(secondToken);
    });
  });

  describe("parseArgs()", () => {
    test("splits flags, files and raw args from process.argv in dev mode", () => {
      electronMocks.isPackaged = false;
      const originalArgv = process.argv;
      process.argv = ["node", "electron/index.js", "--foo", "model.msh", "-x"];

      const result = parseArgs();

      expect(result).toStrictEqual({
        flags: ["--foo"],
        files: ["model.msh"],
        raw: ["--foo", "model.msh", "-x"],
      });

      process.argv = originalArgv;
    });

    test("drops one fewer leading argument when packaged", () => {
      electronMocks.isPackaged = true;
      const originalArgv = process.argv;
      process.argv = ["Vease.exe", "model.msh"];

      const result = parseArgs();

      expect(result).toStrictEqual({ flags: [], files: ["model.msh"], raw: ["model.msh"] });

      process.argv = originalArgv;
    });
  });
});
