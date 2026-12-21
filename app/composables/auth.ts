// Third-party imports
import {
  type Auth,
  EmailAuthProvider,
  type User,
  createUserWithEmailAndPassword,
  deleteUser,
  reauthenticateWithCredential,
  signInWithEmailAndPassword,
  signOut,
} from "firebase/auth";
import { getCurrentUser, useFirebaseAuth } from "vuefire";
import { FirebaseError } from "firebase/app";
import { appMode } from "@ogw_shared/app_mode";
import { consola } from "consola";
import { useInfraStore } from "@ogw_front/stores/infra";

// Local imports
import type { Email, Password } from "@vease/types/auth";
import cloud_api_schemas, {
  type AuthSendPasswordResetResponse,
} from "@geode/cloud-api/cloud_api_typed_schemas.js";
import { ensureVerifiedUser, loginWithCustomToken } from "@vease/utils/verified_login";
import type { Message } from "@ogw_front/types/ui";
import { useAPIStore } from "@ogw_front/stores/api";

interface DesktopElectronAPI {
  save_credentials: (args: { email: Email; password: Password }) => void;
  get_credentials: () => Promise<{
    success: boolean;
    credentials?: { email: Email; password: Password };
    error?: Message;
  }>;
  delete_credentials: () => Promise<{ success: boolean; error?: Message }>;
  reject_credentials: () => Promise<{ success: boolean; error?: Message }>;
}

// The Firebase errors of a wrong email or password: any other failure (network, unverified email)
// Keeps the credentials for the next launch
const REFUSED_CREDENTIALS_CODES = new Set([
  "auth/invalid-credential",
  "auth/invalid-login-credentials",
  "auth/invalid-email",
  "auth/user-disabled",
  "auth/user-not-found",
  "auth/wrong-password",
]);

function areCredentialsRefused(error: unknown): boolean {
  return error instanceof FirebaseError && REFUSED_CREDENTIALS_CODES.has(error.code);
}

function hasDesktopElectronAPI(
  value: typeof globalThis,
): value is typeof globalThis & { electronAPI: DesktopElectronAPI } {
  return "electronAPI" in value;
}

function getDesktopElectronAPI(): DesktopElectronAPI {
  const globalScope = globalThis;
  if (!hasDesktopElectronAPI(globalScope)) {
    throw new Error("Desktop electron API is not available");
  }
  return globalScope.electronAPI;
}

interface UseAuthReturn {
  user: ReturnType<typeof useCurrentUser>;
  isUserAuthenticated: ComputedRef<boolean>;
  isAutoLoginPending: Ref<boolean>;
  autoLogin: () => Promise<void>;
  deleteAccount: (password: Password) => Promise<void>;
  register: (email: Email, password: Password) => Promise<User>;
  login: (email: Email, password: Password) => Promise<User>;
  loginWithCustomToken: (customToken: string) => Promise<User>;
  logout: () => Promise<void>;
  resetPassword: (email: Email) => Promise<unknown>;
}

//oxlint-disable max-lines-per-function
function useAuth(): UseAuthReturn {
  const firebaseAuth = useFirebaseAuth();
  if (!firebaseAuth) {
    throw new Error("Firebase auth is not initialized");
  }
  const auth: Auth = firebaseAuth;
  const user = useCurrentUser();
  const APIStore = useAPIStore();
  const infraStore = useInfraStore();

  // A verified user only: login() signs in before checking the email, and that window must not launch the app
  const isUserAuthenticated = computed(() => user.value?.emailVerified === true);
  // True while autoLogin restores the session: the launcher waits instead of showing the login form
  const isAutoLoginPending = useState("auth_auto_login_pending", () => false);

  async function register(email: Email, password: Password): Promise<User> {
    const { user: newUser } = await createUserWithEmailAndPassword(auth, email, password);
    const schema = cloud_api_schemas.cloud_api.auth.send_verification;
    const params = { email };
    await APIStore.request({ schema, params });
    await signOut(auth);
    return newUser;
  }

  async function login(email: Email, password: Password): Promise<User> {
    const { user: signedInUser } = await signInWithEmailAndPassword(auth, email, password);
    const loggedInUser = await ensureVerifiedUser(auth, signedInUser);
    if (infraStore.app_mode === appMode.DESKTOP) {
      getDesktopElectronAPI().save_credentials({
        email,
        password,
      });
    }
    return loggedInUser;
  }

  async function loginWithToken(customToken: string): Promise<User> {
    const loggedInUser = await loginWithCustomToken(auth, customToken);
    return loggedInUser;
  }

  // The credentials of the environment come first: when Firebase refuses them, the saved ones are tried next
  async function loginWithSavedCredentials(): Promise<void> {
    const electronAPI = getDesktopElectronAPI();
    try {
      const { success, credentials, error } = await electronAPI.get_credentials();
      if (!success) {
        consola.error("Failed to get credentials:", error);
        return;
      }
      if (!credentials) {
        return;
      }
      const { email, password } = credentials;
      try {
        await login(email, password);
      } catch (loginError) {
        consola.error("Auto-login failed:", loginError);
        if (!areCredentialsRefused(loginError)) {
          return;
        }
        const rejection = await electronAPI.reject_credentials();
        if (rejection.success) {
          await loginWithSavedCredentials();
        }
      }
    } catch (error) {
      consola.error("Failed to get credentials:", error);
    }
  }

  // Restores Firebase's persisted session first, and falls back to saved Desktop credentials
  // When no verified user is already signed in
  async function autoLogin(): Promise<void> {
    isAutoLoginPending.value = true;
    try {
      const currentUser = await getCurrentUser();
      if (currentUser?.emailVerified === true) {
        return;
      }
      if (infraStore.app_mode === appMode.DESKTOP) {
        await loginWithSavedCredentials();
      }
    } catch (error) {
      consola.error("Failed to restore the session:", error);
    } finally {
      isAutoLoginPending.value = false;
    }
  }

  async function logout(): Promise<void> {
    if (infraStore.app_mode === appMode.DESKTOP) {
      try {
        const { success } = await getDesktopElectronAPI().delete_credentials();
        if (!success) {
          consola.error("Failed to delete credentials");
          return;
        }
      } catch (error) {
        consola.error("Failed to delete credentials:", error);
      }
    }
    await signOut(auth);
  }

  async function deleteAccount(password: Password): Promise<void> {
    const currentUser = user.value;
    if (!currentUser) {
      throw new Error("No user logged in");
    }

    // Re-authenticate before deleting (required by Identity Platform)
    const credential = EmailAuthProvider.credential(currentUser.email ?? "", password);
    await reauthenticateWithCredential(currentUser, credential);

    await deleteUser(currentUser);
    await logout();
  }

  async function resetPassword(email: Email): Promise<AuthSendPasswordResetResponse> {
    const schema = cloud_api_schemas.cloud_api.auth.send_password_reset;
    const params = { email };
    try {
      return await APIStore.request({ schema, params }, { skip_feedback_error: true });
    } catch (error: unknown) {
      if (error instanceof Error && error.message) {
        throw error;
      }
      throw new Error("Failed to send password reset email.", { cause: error });
    }
  }
  return {
    user,
    isUserAuthenticated,
    isAutoLoginPending,
    autoLogin,
    deleteAccount,
    register,
    login,
    loginWithCustomToken: loginWithToken,
    logout,
    resetPassword,
  };
}
export { useAuth };
