import { beforeEach, describe, expect, test, vi } from "vitest";
import { type createRemoteJWKSet, jwtVerify } from "jose";
import { FIREBASE_PROJECT_ID } from "#shared/firebase";
import { consola } from "consola";
import { createMockEvent } from "@vease_tests/utils/server_utils";
import { getResponseStatus } from "h3";
import { mockNuxtImport } from "@nuxt/test-utils/runtime";
import requireUser from "@vease_server/middleware/require_user";

vi.setConfig({ testTimeout: 10_000 });

// Stand-in for the remote key set, only passed through to the mocked jwtVerify
const { FIREBASE_KEYS } = vi.hoisted(() => ({
  // oxlint-disable-next-line no-unsafe-type-assertion -- never called, only compared by identity
  FIREBASE_KEYS: { name: "firebase keys" } as unknown as ReturnType<typeof createRemoteJWKSet>,
}));

vi.mock(import("jose"), () => ({
  createRemoteJWKSet: vi.fn<typeof createRemoteJWKSet>().mockReturnValue(FIREBASE_KEYS),
  // oxlint-disable-next-line no-unsafe-type-assertion -- a mock only takes jwtVerify's last overload, the one the middleware calls
  jwtVerify: vi.fn<typeof jwtVerify>() as unknown as typeof jwtVerify,
}));

// The build-time login switch, on as in every shipped build unless a test turns it off
const { appConfig } = vi.hoisted(() => ({ appConfig: { vease: { requireLogin: true } } }));
mockNuxtImport("useAppConfig", () => (): typeof appConfig => appConfig);

const NOT_HANDLED = 200;
const UNAUTHORIZED = 401;
const TOKEN = "id-token";
const RUN_BACK = "/api/local/app/run_back";
const SPAWNING_ROUTES = [RUN_BACK, "/api/local/app/run_viewer", "/api/local/extensions/run"];
const UNGUARDED_ROUTES = [
  "/api/local/app/kill",
  "/api/local/app/project_folder_path",
  "/api/local/extensions/kill",
  "/api/controller/version",
];

function requestEvent(
  url: string,
  headers: Record<string, string> = {},
): ReturnType<typeof createMockEvent> {
  return createMockEvent({ method: "POST", url, headers });
}

function bearer(token: string): Record<string, string> {
  return { authorization: `Bearer ${token}` };
}

function verifiedPayload(emailVerified: unknown): Awaited<ReturnType<typeof jwtVerify>> {
  return {
    payload: { sub: "user-id", email_verified: emailVerified },
    protectedHeader: { alg: "RS256" },
  };
}

describe("the require_user server middleware", () => {
  beforeEach(() => {
    vi.spyOn(consola, "warn").mockReturnValue(undefined);
    vi.mocked(jwtVerify).mockReset();
    vi.mocked(jwtVerify).mockResolvedValue(verifiedPayload(true));
    appConfig.vease.requireLogin = true;
  });

  test("fetches Google's public keys once, when the module loads, and caches them for an hour", async () => {
    // Loads the middleware again: vitest may clear the calls made while the test file was imported
    vi.resetModules();
    const jose = await import("jose");
    vi.mocked(jose.createRemoteJWKSet).mockClear();
    await import("@vease_server/middleware/require_user");

    expect(vi.mocked(jose.createRemoteJWKSet).mock.calls).toStrictEqual([
      [
        new URL(
          "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com",
        ),
        { cacheMaxAge: 3_600_000 },
      ],
    ]);
  });

  test.each(SPAWNING_ROUTES)("rejects %s without a token", async (route) => {
    const event = requestEvent(route);

    await expect(requireUser(event)).resolves.toStrictEqual({
      code: UNAUTHORIZED,
      name: "Unauthorized",
      description: "Missing user token",
    });
    expect(getResponseStatus(event)).toBe(UNAUTHORIZED);
    expect(jwtVerify).not.toHaveBeenCalled();
  });

  test("rejects a header that is not a bearer token", async () => {
    const event = requestEvent(RUN_BACK, { authorization: `Basic ${TOKEN}` });

    await expect(requireUser(event)).resolves.toMatchObject({ code: UNAUTHORIZED });
    expect(jwtVerify).not.toHaveBeenCalled();
  });

  test("rejects a token that does not verify", async () => {
    vi.mocked(jwtVerify).mockRejectedValue(new Error("signature verification failed"));
    const event = requestEvent(RUN_BACK, bearer(TOKEN));

    await expect(requireUser(event)).resolves.toMatchObject({ code: UNAUTHORIZED });
    expect(getResponseStatus(event)).toBe(UNAUTHORIZED);
  });

  test.each([false, undefined, "true"])(
    "rejects a valid token whose email_verified is %s",
    async (emailVerified) => {
      vi.mocked(jwtVerify).mockResolvedValue(verifiedPayload(emailVerified));
      const event = requestEvent(RUN_BACK, bearer(TOKEN));

      await expect(requireUser(event)).resolves.toMatchObject({ code: UNAUTHORIZED });
      expect(getResponseStatus(event)).toBe(UNAUTHORIZED);
    },
  );

  test.each(SPAWNING_ROUTES)("lets %s through with a verified user's token", async (route) => {
    const event = requestEvent(route, bearer(TOKEN));

    await expect(requireUser(event)).resolves.toBeUndefined();
    expect(getResponseStatus(event)).toBe(NOT_HANDLED);
    expect(vi.mocked(jwtVerify).mock.calls).toStrictEqual([
      [
        TOKEN,
        FIREBASE_KEYS,
        {
          issuer: `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`,
          audience: FIREBASE_PROJECT_ID,
          algorithms: ["RS256"],
        },
      ],
    ]);
  });

  test("guards a route reached with a trailing slash or a query", async () => {
    await expect(requireUser(requestEvent(`${RUN_BACK}/`))).resolves.toMatchObject({
      code: UNAUTHORIZED,
    });
    await expect(requireUser(requestEvent(`${RUN_BACK}?force=1`))).resolves.toMatchObject({
      code: UNAUTHORIZED,
    });
  });

  test.each(UNGUARDED_ROUTES)("does not check the token on %s", async (route) => {
    const event = requestEvent(route);

    await expect(requireUser(event)).resolves.toBeUndefined();
    expect(getResponseStatus(event)).toBe(NOT_HANDLED);
    expect(jwtVerify).not.toHaveBeenCalled();
  });

  test.each(SPAWNING_ROUTES)("lets %s through without a token when login is off", async (route) => {
    appConfig.vease.requireLogin = false;
    const event = requestEvent(route);

    await expect(requireUser(event)).resolves.toBeUndefined();
    expect(getResponseStatus(event)).toBe(NOT_HANDLED);
    expect(jwtVerify).not.toHaveBeenCalled();
  });
});
