import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import {
  deleteCredentials,
  getCredentials,
  rejectCredentials,
  takeEnvCredentials,
} from "~~/utils/desktop_credentials";

vi.setConfig({ testTimeout: 10_000 });

const STORED = { email: "saved@b.com", password: "saved" };
const FROM_ENV = { email: "env@b.com", password: "env-pw" };

// Electron main-process code: see desktop.nuxt.test.ts for why "electron" is fully mocked
const fsMocks = vi.hoisted(() => ({
  existsSync: vi.fn<(path: string) => boolean>(),
  readFileSync: vi.fn<(path: string) => Buffer>(),
  unlinkSync: vi.fn<(path: string) => void>(),
}));

vi.mock(import("electron"), () => {
  const mocked = {
    safeStorage: {
      decryptString: vi.fn<(buffer: Buffer) => string>((buffer) =>
        buffer.toString("utf8").replace(/^encrypted:/u, ""),
      ),
    },
  };
  // oxlint-disable-next-line no-unsafe-type-assertion -- electron mock can't reproduce the full CrossProcessExports shape
  return mocked as unknown as typeof Electron.CrossProcessExports;
});

vi.mock(import("node:fs"), async (importOriginal) => {
  const actual = await importOriginal();
  const mocked = { ...actual, ...fsMocks, default: { ...actual, ...fsMocks } };
  // oxlint-disable-next-line no-unsafe-type-assertion -- mock only implements the members this codebase calls, not node:fs's full overload set
  return mocked as unknown as typeof actual;
});

vi.mock(import("~~/utils/desktop_user_data"), () => ({ userDataPath: "/fake/userData" }));

describe("the credentials of $VEASE_EMAIL and $VEASE_PASSWORD", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    fsMocks.existsSync.mockReturnValue(true);
    fsMocks.readFileSync.mockReturnValue(Buffer.from(`encrypted:${JSON.stringify(STORED)}`));
    takeEnvCredentials({});
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  test("takeEnvCredentials() moves both variables out of the environment", () => {
    const env = { VEASE_EMAIL: FROM_ENV.email, VEASE_PASSWORD: FROM_ENV.password, OTHER: "kept" };

    takeEnvCredentials(env);

    expect(env).toStrictEqual({ OTHER: "kept" });
  });

  test("takeEnvCredentials() reads the process environment by default", () => {
    vi.stubEnv("VEASE_EMAIL", FROM_ENV.email);
    vi.stubEnv("VEASE_PASSWORD", FROM_ENV.password);

    takeEnvCredentials();

    expect(process.env).not.toHaveProperty("VEASE_EMAIL");
    expect(process.env).not.toHaveProperty("VEASE_PASSWORD");
    expect(getCredentials()).toStrictEqual({ success: true, credentials: FROM_ENV });
  });

  test("getCredentials() returns them before the saved ones", () => {
    takeEnvCredentials({ VEASE_EMAIL: FROM_ENV.email, VEASE_PASSWORD: FROM_ENV.password });

    expect(getCredentials()).toStrictEqual({ success: true, credentials: FROM_ENV });
    expect(fsMocks.readFileSync).not.toHaveBeenCalled();
  });

  test.each<Record<string, string>>([
    { VEASE_EMAIL: FROM_ENV.email },
    { VEASE_PASSWORD: FROM_ENV.password },
    { VEASE_EMAIL: FROM_ENV.email, VEASE_PASSWORD: "" },
    { VEASE_EMAIL: "", VEASE_PASSWORD: FROM_ENV.password },
  ])("getCredentials() falls back on the saved ones without both variables: %o", (variables) => {
    const env = { ...variables };

    takeEnvCredentials(env);

    expect(env).toStrictEqual({});
    expect(getCredentials()).toStrictEqual({ success: true, credentials: STORED });
  });

  test("deleteCredentials() forgets them", () => {
    takeEnvCredentials({ VEASE_EMAIL: FROM_ENV.email, VEASE_PASSWORD: FROM_ENV.password });

    deleteCredentials();

    expect(getCredentials()).toStrictEqual({ success: true, credentials: STORED });
    expect(fsMocks.unlinkSync).toHaveBeenCalledWith(expect.stringContaining("credentials.dat"));
  });

  test("rejectCredentials() drops them and keeps the saved ones", () => {
    takeEnvCredentials({ VEASE_EMAIL: FROM_ENV.email, VEASE_PASSWORD: FROM_ENV.password });

    rejectCredentials();

    expect(getCredentials()).toStrictEqual({ success: true, credentials: STORED });
    expect(fsMocks.unlinkSync).not.toHaveBeenCalled();
  });

  test("rejectCredentials() deletes the saved ones without them", () => {
    rejectCredentials();

    expect(fsMocks.unlinkSync).toHaveBeenCalledWith(expect.stringContaining("credentials.dat"));
  });
});
