// Third party imports
import { computed, ref } from "vue";
import type { User } from "firebase/auth";
import { vi } from "vitest";

// Local imports
import { useAuth } from "@vease/composables/auth";

// Requires the test file to vi.mock the auth composable
function mockAuthComposable(isAuthenticated: boolean, user?: Partial<User>): void {
  vi.mocked(useAuth, { partial: true, deep: true }).mockReturnValue({
    isUserAuthenticated: computed(() => isAuthenticated),
    user: ref(isAuthenticated ? user : undefined),
    autoLogin: vi.fn<() => Promise<void>>(),
    deleteAccount: vi.fn<(password: string) => Promise<void>>(),
    register: vi.fn<(email: string, password: string) => Promise<User>>(),
    login: vi.fn<(email: string, password: string) => Promise<User>>(),
    logout: vi.fn<() => Promise<void>>(),
    resetPassword: vi.fn<(email: string) => Promise<unknown>>(),
  });
}

export { mockAuthComposable };
