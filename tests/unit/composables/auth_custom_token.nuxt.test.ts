import {
  type Auth,
  type UserCredential,
  type createUserWithEmailAndPassword,
  type deleteUser,
  type reauthenticateWithCredential,
  signInWithCustomToken,
  type signInWithEmailAndPassword,
  signOut,
} from "firebase/auth";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { mockUserRef, resetAuthMocks } from "@vease_tests/utils/auth_harness";
import { appMode } from "@ogw_shared/app_mode";
import { loginWithCustomToken } from "@vease/utils/verified_login";
import { useAuth } from "@vease/composables/auth";
import { useFirebaseAuth } from "vuefire";
import { useInfraStore } from "@ogw_front/stores/infra";

vi.setConfig({ testTimeout: 10_000 });

vi.mock(import("firebase/auth"), async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    createUserWithEmailAndPassword: vi.fn<typeof createUserWithEmailAndPassword>(),
    signInWithEmailAndPassword: vi.fn<typeof signInWithEmailAndPassword>(),
    signInWithCustomToken: vi.fn<typeof signInWithCustomToken>(),
    signOut: vi.fn<typeof signOut>().mockResolvedValue(undefined),
    reauthenticateWithCredential: vi
      .fn<typeof reauthenticateWithCredential>()
      // oxlint-disable-next-line no-unsafe-type-assertion -- partial mock of the firebase UserCredential type; the resolved value is unused by this suite, see tests/unit/server/utils/data_file.nuxt.test.ts for the established pattern
      .mockResolvedValue(undefined as unknown as UserCredential),
    deleteUser: vi.fn<typeof deleteUser>().mockResolvedValue(undefined),
  };
});

vi.mock(import("vuefire"), async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    useFirebaseAuth: vi.fn<typeof useFirebaseAuth>(),
    useCurrentUser: (): ReturnType<typeof actual.useCurrentUser> =>
      // oxlint-disable-next-line no-unsafe-type-assertion -- test doubles only implement the User fields this suite touches, see tests/unit/server/utils/data_file.nuxt.test.ts for the established pattern
      mockUserRef as unknown as ReturnType<typeof actual.useCurrentUser>,
  };
});

const CUSTOM_TOKEN = "custom-token";
const UNVERIFIED_EMAIL_ERROR =
  "Please verify your email address before logging in. If you did not receive the email, check your spam or quarantine folder.";

// oxlint-disable-next-line no-unsafe-type-assertion -- partial mock of the Auth type; only its identity is checked
const COMPOSABLE_AUTH = { name: "composable-auth" } as unknown as Auth;

function signInResolvesWith(user: unknown): void {
  /* oxlint-disable no-unsafe-type-assertion -- partial mock of the firebase UserCredential type; only the fields this suite touches are needed */
  vi.mocked(signInWithCustomToken).mockResolvedValue({
    user,
    providerId: undefined,
    operationType: "signIn",
  } as unknown as UserCredential);
  /* oxlint-enable no-unsafe-type-assertion */
}

describe("the custom token login", () => {
  const mockUser = {
    email: "test@example.com",
    emailVerified: true,
    reload: vi.fn<() => Promise<void>>().mockResolvedValue(undefined),
  };

  beforeEach(() => {
    resetAuthMocks(mockUser);
    vi.mocked(useFirebaseAuth).mockReturnValue(COMPOSABLE_AUTH);
  });

  test("signs in with the token and returns the verified user", async () => {
    signInResolvesWith(mockUser);
    // oxlint-disable-next-line no-unsafe-type-assertion -- partial mock of the Auth type; only its identity is checked
    const auth = { name: "explicit-auth" } as unknown as Auth;

    await expect(loginWithCustomToken(auth, CUSTOM_TOKEN)).resolves.toBe(mockUser);
    expect(signInWithCustomToken).toHaveBeenCalledWith(auth, CUSTOM_TOKEN);
    // oxlint-disable-next-line vitest/prefer-called-times -- shared config also enables the contradictory prefer-called-once
    expect(mockUser.reload).toHaveBeenCalledOnce();
    expect(signOut).not.toHaveBeenCalled();
  });

  test("signs an unverified user out and throws", async () => {
    const unverifiedUser = {
      email: "unverified@example.com",
      emailVerified: false,
      reload: vi.fn<() => Promise<void>>().mockResolvedValue(undefined),
    };
    signInResolvesWith(unverifiedUser);

    await expect(useAuth().loginWithCustomToken(CUSTOM_TOKEN)).rejects.toThrow(
      UNVERIFIED_EMAIL_ERROR,
    );
    // oxlint-disable-next-line vitest/prefer-called-times -- shared config also enables the contradictory prefer-called-once
    expect(unverifiedUser.reload).toHaveBeenCalledOnce();
    expect(signInWithCustomToken).toHaveBeenCalledWith(COMPOSABLE_AUTH, CUSTOM_TOKEN);
    expect(signOut).toHaveBeenCalledExactlyOnceWith(COMPOSABLE_AUTH);
  });

  test("saves no credentials in Desktop mode", async () => {
    const infraStore = useInfraStore();
    infraStore.app_mode = appMode.DESKTOP;
    const saveCredentialsSpy = vi.fn<(args: { email: string; password: string }) => void>();
    const electronAPI = { save_credentials: saveCredentialsSpy };
    // oxlint-disable-next-line no-unsafe-type-assertion -- no ambient type declares electronAPI on globalThis; this test-only augmentation mirrors app/composables/auth.ts's DesktopElectronAPI
    (globalThis as unknown as { electronAPI: typeof electronAPI }).electronAPI = electronAPI;
    signInResolvesWith(mockUser);

    await expect(useAuth().loginWithCustomToken(CUSTOM_TOKEN)).resolves.toBe(mockUser);
    expect(signInWithCustomToken).toHaveBeenCalledWith(COMPOSABLE_AUTH, CUSTOM_TOKEN);
    expect(saveCredentialsSpy).not.toHaveBeenCalled();
  });
});
