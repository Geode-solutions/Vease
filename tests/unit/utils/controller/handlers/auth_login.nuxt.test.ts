import {
  type Auth,
  type User,
  type UserCredential,
  browserSessionPersistence,
  getAuth,
  setPersistence,
  signInWithCustomToken,
  signOut,
} from "firebase/auth";
import { beforeEach, describe, expect, test, vi } from "vitest";
import type { FirebaseApp } from "firebase/app";
import { UNVERIFIED_EMAIL_MESSAGE } from "@vease/utils/verified_login";
import { parseNull } from "@vease_tests/utils/null_value";
import { runControllerCommand } from "@vease_tests/utils/controller_command";
import { useFirebaseApp } from "vuefire";

vi.setConfig({ testTimeout: 10_000 });

vi.mock(import("firebase/auth"), async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    getAuth: vi.fn<typeof getAuth>(),
    setPersistence: vi.fn<typeof setPersistence>().mockResolvedValue(undefined),
    signInWithCustomToken: vi.fn<typeof signInWithCustomToken>(),
    signOut: vi.fn<typeof signOut>().mockResolvedValue(undefined),
  };
});

vi.mock(import("vuefire"), async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, useFirebaseApp: vi.fn<typeof useFirebaseApp>() };
});

const TOKEN_UID = "user-1";
const EMAIL = "test@example.com";
const INVALID_TOKEN_ERROR = "Invalid custom token";

// Firebase custom tokens are JWTs: the handler only reads the uid claim of their payload
function base64url(text: string): string {
  return btoa(text).replaceAll("+", "-").replaceAll("/", "_").replace(/[=]+$/u, "");
}
function customToken(claims: unknown): string {
  const header = base64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  return `${header}.${base64url(JSON.stringify(claims))}.signature`;
}
const CUSTOM_TOKEN = customToken({ uid: TOKEN_UID, iss: "service-account" });

interface FakeUser {
  uid: string;
  email: string | null;
  emailVerified: boolean;
  reload: () => Promise<void>;
}
function fakeUser(fields: Partial<FakeUser> = {}): FakeUser {
  return {
    uid: TOKEN_UID,
    email: EMAIL,
    emailVerified: true,
    reload: vi.fn<() => Promise<void>>().mockResolvedValue(undefined),
    ...fields,
  };
}

/* oxlint-disable no-unsafe-type-assertion -- partial Firebase doubles: only the fields the login reads */
const FIREBASE_APP = { name: "[DEFAULT]" } as unknown as FirebaseApp;
const auth: { app: FirebaseApp; currentUser: User | null } = {
  app: FIREBASE_APP,
  currentUser: parseNull(),
};
function signInResolvesWith(user: FakeUser): void {
  vi.mocked(signInWithCustomToken).mockResolvedValue({
    user,
    providerId: undefined,
    operationType: "signIn",
  } as unknown as UserCredential);
}
function signedInAs(user: FakeUser | null): void {
  auth.currentUser = user as unknown as User | null;
}
const AUTH = auth as unknown as Auth;
/* oxlint-enable no-unsafe-type-assertion */

async function login(token = CUSTOM_TOKEN): Promise<unknown> {
  const result = await runControllerCommand("auth-login", { custom_token: token });
  return result;
}

describe("the auth-login controller handler", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    signedInAs(parseNull());
    vi.mocked(useFirebaseApp).mockReturnValue(FIREBASE_APP);
    vi.mocked(getAuth).mockReturnValue(AUTH);
  });

  test("signs in for the tab only when nobody is signed in, and returns the email only", async () => {
    signInResolvesWith(fakeUser());

    await expect(login()).resolves.toStrictEqual({ email: EMAIL });
    expect(getAuth).toHaveBeenCalledWith(FIREBASE_APP);
    expect(setPersistence).toHaveBeenCalledWith(AUTH, browserSessionPersistence);
    expect(signInWithCustomToken).toHaveBeenCalledWith(AUTH, CUSTOM_TOKEN);

    // The session persistence must be set before the sign-in, which it applies to
    const [persistenceOrder = Infinity] = vi.mocked(setPersistence).mock.invocationCallOrder;
    const [signInOrder = 0] = vi.mocked(signInWithCustomToken).mock.invocationCallOrder;

    expect(persistenceOrder).toBeLessThan(signInOrder);
  });

  test("signs another verified user out, then signs the token's user in for the tab", async () => {
    signedInAs(fakeUser({ uid: "user-2", email: "other@example.com" }));
    signInResolvesWith(fakeUser());

    await expect(login()).resolves.toStrictEqual({ email: EMAIL });
    expect(signOut).toHaveBeenCalledWith(AUTH);
    expect(setPersistence).toHaveBeenCalledWith(AUTH, browserSessionPersistence);
    expect(signInWithCustomToken).toHaveBeenCalledWith(AUTH, CUSTOM_TOKEN);

    // The other user is gone before the session persistence and the sign-in apply
    const [signOutOrder = Infinity] = vi.mocked(signOut).mock.invocationCallOrder;
    const [persistenceOrder = 0] = vi.mocked(setPersistence).mock.invocationCallOrder;

    expect(signOutOrder).toBeLessThan(persistenceOrder);
  });

  test("keeps the session of the same verified user and returns its email", async () => {
    signedInAs(fakeUser());

    await expect(login()).resolves.toStrictEqual({ email: EMAIL });
    expect(setPersistence).not.toHaveBeenCalled();
    expect(signInWithCustomToken).not.toHaveBeenCalled();
    expect(signOut).not.toHaveBeenCalled();
  });

  test("signs in over an unverified user", async () => {
    signedInAs(fakeUser({ uid: "user-2", emailVerified: false }));
    signInResolvesWith(fakeUser());

    await expect(login()).resolves.toStrictEqual({ email: EMAIL });
    expect(setPersistence).toHaveBeenCalledWith(AUTH, browserSessionPersistence);
    expect(signInWithCustomToken).toHaveBeenCalledWith(AUTH, CUSTOM_TOKEN);
  });

  test.each([
    ["not a JWT", "not-a-jwt"],
    ["a payload that is not JSON", `header.${base64url("not json")}.signature`],
    ["no uid claim", customToken({ sub: TOKEN_UID })],
    ["an empty uid claim", customToken({ uid: "" })],
  ])("rejects a custom token with %s, without signing in", async (_case, token) => {
    await expect(login(token)).rejects.toThrow(INVALID_TOKEN_ERROR);
    expect(signInWithCustomToken).not.toHaveBeenCalled();
  });

  test("rejects a verified user without an email", async () => {
    signInResolvesWith(fakeUser({ email: parseNull() }));

    await expect(login()).rejects.toThrow("The signed-in user has no email address");
  });

  test("signs an unverified user out and propagates the unverified email error", async () => {
    signInResolvesWith(fakeUser({ emailVerified: false }));

    await expect(login()).rejects.toThrow(UNVERIFIED_EMAIL_MESSAGE);
    // oxlint-disable-next-line vitest/prefer-called-times -- shared config also enables the contradictory prefer-called-once
    expect(signOut).toHaveBeenCalledOnce();
  });
});
