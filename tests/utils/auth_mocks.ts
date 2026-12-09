// Third party imports
import { computed, ref } from "vue";
import { vi } from "vitest";

// Local imports
import { useAuth } from "@vease/composables/auth";
import { useAuthPage } from "@vease/composables/auth_page";

// The signed in user is given when authenticated. Requires the test file to vi.mock @vease/composables/auth
function mockAuth(authenticated: boolean, user?: unknown): void {
  const authStoreStub = {
    isUserAuthenticated: computed(() => authenticated),
    user: ref(authenticated ? user : undefined),
    autoLogin: vi.fn<() => Promise<void>>(),
    deleteAccount: vi.fn<(password: string) => Promise<void>>(),
    register: vi.fn<(email: string, password: string) => Promise<unknown>>(),
    login: vi.fn<(email: string, password: string) => Promise<unknown>>(),
    logout: vi.fn<() => Promise<void>>(),
    resetPassword: vi.fn<(email: string) => Promise<unknown>>(),
  };
  vi.mocked(useAuth).mockReturnValue(
    // oxlint-disable-next-line no-unsafe-type-assertion -- simplified mock cast to full composable return type, established repo pattern.
    authStoreStub as unknown as ReturnType<typeof useAuth>,
  );
}

// The composable's refs are module-level singletons; every test resets them.
function resetAuthPageState(): ReturnType<typeof useAuthPage> {
  const authPage = useAuthPage();
  authPage.isLogin.value = true;
  authPage.loading.value = false;
  authPage.error.value = "";
  authPage.successMessage.value = "";
  authPage.email.value = "";
  authPage.password.value = "";
  authPage.confirmPassword.value = "";
  authPage.showForgotPassword.value = false;
  authPage.forgotPasswordEmail.value = "";
  authPage.forgotPasswordLoading.value = false;
  return authPage;
}

export { mockAuth, resetAuthPageState };
