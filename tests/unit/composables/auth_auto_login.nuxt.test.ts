import { type Mock, beforeEach, describe, expect, test, vi } from "vitest";
import { type UserCredential, signInWithEmailAndPassword, type signOut } from "firebase/auth";
import { getCurrentUser, type useFirebaseAuth } from "vuefire";
import { mockUserRef, resetAuthMocks } from "@vease_tests/utils/auth_harness";
import { FirebaseError } from "firebase/app";
import { appMode } from "@ogw_shared/app_mode";
import { parseNull } from "@vease_tests/utils/null_value";
import { useAuth } from "@vease/composables/auth";
import { useInfraStore } from "@ogw_front/stores/infra";

vi.setConfig({ testTimeout: 10_000 });

vi.mock(import("firebase/auth"), async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    signInWithEmailAndPassword: vi.fn<typeof signInWithEmailAndPassword>(),
    signOut: vi.fn<typeof signOut>().mockResolvedValue(undefined),
  };
});

vi.mock(import("vuefire"), async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    getCurrentUser: vi.fn<typeof actual.getCurrentUser>(),
    useFirebaseAuth: vi.fn<typeof useFirebaseAuth>(),
    useCurrentUser: (): ReturnType<typeof actual.useCurrentUser> =>
      // oxlint-disable-next-line no-unsafe-type-assertion -- test doubles only implement the User fields this suite touches, see tests/unit/server/utils/data_file.nuxt.test.ts for the established pattern
      mockUserRef as unknown as ReturnType<typeof actual.useCurrentUser>,
  };
});

interface Credentials {
  email: string;
  password: string;
}
interface GetCredentialsResult {
  success: boolean;
  credentials?: Credentials;
}
interface ElectronAPIMock {
  get_credentials: Mock<() => Promise<GetCredentialsResult>>;
  save_credentials: Mock<(args: Credentials) => void>;
  delete_credentials: Mock<() => Promise<{ success: boolean }>>;
  reject_credentials: Mock<() => Promise<{ success: boolean }>>;
}

const CREDENTIALS: Credentials = { email: "test@example.com", password: "password123" };
const ENV_CREDENTIALS: Credentials = { email: "env@example.com", password: "wrong-password" };
const REFUSED = new FirebaseError(
  "auth/invalid-credential",
  "Firebase: Error (auth/invalid-credential).",
);

// The saved credentials are set by each test, on get_credentials
function mockElectronAPI(): ElectronAPIMock {
  const electronAPI: ElectronAPIMock = {
    get_credentials: vi.fn<() => Promise<GetCredentialsResult>>(),
    save_credentials: vi.fn<(args: Credentials) => void>(),
    delete_credentials: vi
      .fn<() => Promise<{ success: boolean }>>()
      .mockResolvedValue({ success: true }),
    reject_credentials: vi
      .fn<() => Promise<{ success: boolean }>>()
      .mockResolvedValue({ success: true }),
  };
  // oxlint-disable-next-line no-unsafe-type-assertion -- no ambient type declares electronAPI on globalThis; this test-only augmentation mirrors app/composables/auth.ts's DesktopElectronAPI
  (globalThis as unknown as { electronAPI: ElectronAPIMock }).electronAPI = electronAPI;
  return electronAPI;
}

describe("the useAuth composable autoLogin action", () => {
  const mockUser = {
    email: CREDENTIALS.email,
    emailVerified: true,
    reload: vi.fn<() => Promise<void>>().mockResolvedValue(undefined),
  };
  // oxlint-disable-next-line no-unsafe-type-assertion -- partial mock of the firebase UserCredential type; only the fields this suite touches are needed, see tests/unit/server/utils/data_file.nuxt.test.ts for the established pattern
  const signInResult = { user: mockUser, operationType: "signIn" } as unknown as UserCredential;

  beforeEach(() => {
    resetAuthMocks(undefined);
    vi.mocked(signInWithEmailAndPassword).mockResolvedValue(signInResult);
  });

  describe("in desktop mode", () => {
    beforeEach(() => {
      useInfraStore().app_mode = appMode.DESKTOP;
    });

    test("is pending until the saved credentials are read and the login is done", async () => {
      const { promise, resolve } = Promise.withResolvers<GetCredentialsResult>();
      const electronAPI = mockElectronAPI();
      electronAPI.get_credentials.mockReturnValue(promise);
      const auth = useAuth();

      const pending = auth.autoLogin();

      expect(auth.isAutoLoginPending.value).toBe(true);

      resolve({ success: true, credentials: CREDENTIALS });
      await pending;

      expect(auth.isAutoLoginPending.value).toBe(false);
      expect(signInWithEmailAndPassword).toHaveBeenCalledWith(
        expect.anything(),
        CREDENTIALS.email,
        CREDENTIALS.password,
      );
      expect(electronAPI.save_credentials).toHaveBeenCalledWith(CREDENTIALS);
      expect(electronAPI.delete_credentials).not.toHaveBeenCalled();
    });

    test("tries the saved credentials when the environment's are refused", async () => {
      vi.mocked(signInWithEmailAndPassword).mockRejectedValueOnce(REFUSED);
      const electronAPI = mockElectronAPI();
      electronAPI.get_credentials
        .mockResolvedValueOnce({ success: true, credentials: ENV_CREDENTIALS })
        .mockResolvedValueOnce({ success: true, credentials: CREDENTIALS });
      const auth = useAuth();

      await auth.autoLogin();

      expect(electronAPI.reject_credentials.mock.calls).toStrictEqual([[]]);
      expect(electronAPI.delete_credentials).not.toHaveBeenCalled();
      expect(electronAPI.save_credentials).toHaveBeenCalledWith(CREDENTIALS);
      expect(auth.isAutoLoginPending.value).toBe(false);
    });

    test("drops refused saved credentials", async () => {
      vi.mocked(signInWithEmailAndPassword).mockRejectedValueOnce(REFUSED);
      const electronAPI = mockElectronAPI();
      electronAPI.get_credentials
        .mockResolvedValueOnce({ success: true, credentials: CREDENTIALS })
        .mockResolvedValueOnce({ success: true });
      const auth = useAuth();

      await auth.autoLogin();

      expect(electronAPI.reject_credentials.mock.calls).toStrictEqual([[]]);
      expect(vi.mocked(signInWithEmailAndPassword).mock.calls).toStrictEqual([
        [expect.anything(), CREDENTIALS.email, CREDENTIALS.password],
      ]);
      expect(auth.isAutoLoginPending.value).toBe(false);
    });

    test("keeps the credentials when the login fails for another reason", async () => {
      vi.mocked(signInWithEmailAndPassword).mockRejectedValueOnce(
        new FirebaseError(
          "auth/network-request-failed",
          "Firebase: Error (auth/network-request-failed).",
        ),
      );
      const electronAPI = mockElectronAPI();
      electronAPI.get_credentials.mockResolvedValue({ success: true, credentials: CREDENTIALS });
      const auth = useAuth();

      await auth.autoLogin();

      expect(electronAPI.reject_credentials).not.toHaveBeenCalled();
      expect(electronAPI.delete_credentials).not.toHaveBeenCalled();
      expect(auth.isAutoLoginPending.value).toBe(false);
    });

    test("reuses an already verified session without logging in again", async () => {
      vi.mocked(getCurrentUser).mockResolvedValue(signInResult.user);
      const electronAPI = mockElectronAPI();
      const auth = useAuth();

      await auth.autoLogin();

      expect(electronAPI.get_credentials).not.toHaveBeenCalled();
      expect(signInWithEmailAndPassword).not.toHaveBeenCalled();
      expect(auth.isAutoLoginPending.value).toBe(false);
    });

    test("does not log in without saved credentials", async () => {
      mockElectronAPI().get_credentials.mockResolvedValue({ success: true });
      const auth = useAuth();

      await auth.autoLogin();

      expect(signInWithEmailAndPassword).not.toHaveBeenCalled();
      expect(auth.isAutoLoginPending.value).toBe(false);
    });

    test("stops pending when the credentials cannot be read", async () => {
      mockElectronAPI().get_credentials.mockRejectedValue(new Error("Keychain locked"));
      const auth = useAuth();

      await auth.autoLogin();

      expect(signInWithEmailAndPassword).not.toHaveBeenCalled();
      expect(auth.isAutoLoginPending.value).toBe(false);
    });
  });

  describe("in browser mode", () => {
    beforeEach(() => {
      useInfraStore().app_mode = appMode.BROWSER;
    });

    test("is pending until vuefire restores the persisted session", async () => {
      const { promise, resolve } = Promise.withResolvers<null>();
      vi.mocked(getCurrentUser).mockReturnValue(promise);
      const electronAPI = mockElectronAPI();
      const auth = useAuth();

      const pending = auth.autoLogin();

      expect(auth.isAutoLoginPending.value).toBe(true);

      resolve(parseNull());
      await pending;

      expect(auth.isAutoLoginPending.value).toBe(false);
      expect(electronAPI.get_credentials).not.toHaveBeenCalled();
      expect(signInWithEmailAndPassword).not.toHaveBeenCalled();
    });

    test("stops pending when vuefire fails to restore the session", async () => {
      vi.mocked(getCurrentUser).mockRejectedValue(new Error("Auth not initialized"));
      const auth = useAuth();

      await auth.autoLogin();

      expect(auth.isAutoLoginPending.value).toBe(false);
    });
  });
});
