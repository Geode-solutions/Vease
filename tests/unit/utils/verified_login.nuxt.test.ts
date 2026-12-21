import { type Auth, type UserCredential, signInWithCustomToken, signOut } from "firebase/auth";
import { UNVERIFIED_EMAIL_MESSAGE, loginWithCustomToken } from "@vease/utils/verified_login";
import { beforeEach, describe, expect, test, vi } from "vitest";

vi.setConfig({ testTimeout: 10_000 });

vi.mock(import("firebase/auth"), async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    signInWithCustomToken: vi.fn<typeof signInWithCustomToken>(),
    signOut: vi.fn<typeof signOut>().mockResolvedValue(undefined),
  };
});

const CUSTOM_TOKEN = "custom-token";

// oxlint-disable-next-line no-unsafe-type-assertion -- partial mock of the Auth type; only its identity is checked
const AUTH = { name: "auth" } as unknown as Auth;

function signInResolvesWith(user: unknown): void {
  /* oxlint-disable no-unsafe-type-assertion -- partial mock of the firebase UserCredential type; only the fields this suite touches are needed */
  vi.mocked(signInWithCustomToken).mockResolvedValue({
    user,
    providerId: undefined,
    operationType: "signIn",
  } as unknown as UserCredential);
  /* oxlint-enable no-unsafe-type-assertion */
}

function testUser(emailVerified: boolean): {
  email: string;
  emailVerified: boolean;
  reload: () => Promise<void>;
} {
  return {
    email: "test@example.com",
    emailVerified,
    reload: vi.fn<() => Promise<void>>().mockResolvedValue(undefined),
  };
}

describe("the custom token login", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test("signs in with the token and returns the verified user", async () => {
    const user = testUser(true);
    signInResolvesWith(user);

    await expect(loginWithCustomToken(AUTH, CUSTOM_TOKEN)).resolves.toBe(user);
    expect(signInWithCustomToken).toHaveBeenCalledWith(AUTH, CUSTOM_TOKEN);
    // oxlint-disable-next-line vitest/prefer-called-times -- shared config also enables the contradictory prefer-called-once
    expect(user.reload).toHaveBeenCalledOnce();
    expect(signOut).not.toHaveBeenCalled();
  });

  test("signs an unverified user out and throws", async () => {
    const user = testUser(false);
    signInResolvesWith(user);

    await expect(loginWithCustomToken(AUTH, CUSTOM_TOKEN)).rejects.toThrow(
      UNVERIFIED_EMAIL_MESSAGE,
    );
    // oxlint-disable-next-line vitest/prefer-called-times -- shared config also enables the contradictory prefer-called-once
    expect(user.reload).toHaveBeenCalledOnce();
    expect(signOut).toHaveBeenCalledExactlyOnceWith(AUTH);
  });
});
