// Third party imports
import {
  type ComputedRef,
  type Ref,
  type VNode,
  computed,
  defineComponent,
  markRaw,
  ref,
} from "vue";
import { type Mock, vi } from "vitest";

// Local imports
import type { MicroserviceStatus } from "@ogw_front/utils/status";
import { getInfraStore } from "@vease/utils/external_stores";
import { useAuth } from "@vease/composables/auth";
import { useColorTheme } from "@vease/composables/color_theme";
import { useExtensions } from "@vease/composables/extensions";

// The page NuxtPage hands to its slot: a single root, so the attributes the launcher sets on it land there
const PAGE_STUB = markRaw(
  defineComponent({
    name: "PageStub",
    template: "<div data-testid='pageStub' />",
  }),
);

// NuxtPage renders its slot with the matched page, like the router does
const NUXT_PAGE_STUB = defineComponent({
  name: "NuxtPage",
  setup(_props, { slots }) {
    return (): VNode[] | undefined => slots.default?.({ Component: PAGE_STUB });
  },
});

const LAUNCHER_STUB = defineComponent({
  name: "Launcher",
  // The props the launcher hands over; Boolean so that `require-auth` reads as true
  props: {
    isUserAuthenticated: Boolean,
    authToken: { type: String, default: undefined },
    requireAuth: Boolean,
    isAuthPending: Boolean,
  },
  template: "<div data-testid='launcherStub'><slot name='auth' /></div>",
});

// A plain object: the hoisted vi.mock factory of the index page test uses it
const VIEWERS_LAYOUT_STUB = {
  name: "ViewersLayoutStub",
  template: "<div data-testid='viewersLayoutStub' />",
};

// The auth state the launcher reads: whether the user is verified, and the signed in user
interface LauncherAuth {
  isUserAuthenticated: ComputedRef<boolean>;
  isAutoLoginPending: Ref<boolean>;
  // Null once signed out, as the current user of vuefire
  user: Ref<LauncherUser | null | undefined>;
}

interface LauncherUser {
  uid?: string;
  emailVerified?: boolean;
  getIdToken: Mock<(forceRefresh?: boolean) => Promise<string>>;
  getIdTokenResult: Mock<() => Promise<{ token: string; claims: { email_verified: boolean } }>>;
}

const ID_TOKEN = "id-token";
const REFRESHED_ID_TOKEN = "refreshed-id-token";

// A user whose current ID token was issued before or after the verification of the email
function launcherUser(isTokenVerified = true): LauncherUser {
  return {
    getIdToken: vi
      .fn<(forceRefresh?: boolean) => Promise<string>>()
      .mockImplementation(async (forceRefresh) => {
        await Promise.resolve();
        return forceRefresh === true ? REFRESHED_ID_TOKEN : ID_TOKEN;
      }),
    getIdTokenResult: vi
      .fn<() => Promise<{ token: string; claims: { email_verified: boolean } }>>()
      .mockResolvedValue({ token: ID_TOKEN, claims: { email_verified: isTokenVerified } }),
  };
}

// Requires the test file to vi.mock the auth module
function mockLauncherAuth(auth: LauncherAuth): void {
  // oxlint-disable-next-line no-unsafe-type-assertion -- partial composable: the launcher only reads these
  vi.mocked(useAuth).mockReturnValue(auth as unknown as ReturnType<typeof useAuth>);
}

// To call in beforeEach. Requires the test file to vi.mock the external stores, auth, color theme and extensions modules
function mockAppLauncherDependencies(status: MicroserviceStatus, isAutoLoginPending = false): void {
  // oxlint-disable-next-line no-unsafe-type-assertion -- partial store: the launcher only reads its status
  vi.mocked(getInfraStore).mockReturnValue({ status } as unknown as ReturnType<
    typeof getInfraStore
  >);
  // No user is logged in
  mockLauncherAuth({
    isUserAuthenticated: computed(() => false),
    isAutoLoginPending: ref(isAutoLoginPending),
    user: ref<undefined>(undefined),
  });
  // oxlint-disable-next-line no-unsafe-type-assertion -- partial composable: the launcher only reads isDark
  vi.mocked(useColorTheme).mockReturnValue({
    isDark: computed(() => false),
  } as unknown as ReturnType<typeof useColorTheme>);
  // oxlint-disable-next-line no-unsafe-type-assertion -- partial composable: no user, so no extension update
  vi.mocked(useExtensions).mockReturnValue({
    updateExtensions: vi.fn<() => Promise<void>>(),
  } as unknown as ReturnType<typeof useExtensions>);
}

export {
  ID_TOKEN,
  LAUNCHER_STUB,
  NUXT_PAGE_STUB,
  REFRESHED_ID_TOKEN,
  VIEWERS_LAYOUT_STUB,
  launcherUser,
  mockAppLauncherDependencies,
  mockLauncherAuth,
};
export type { LauncherUser };
