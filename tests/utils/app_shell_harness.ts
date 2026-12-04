// Third party imports
import { type VNode, computed, defineComponent, markRaw, ref } from "vue";
import { vi } from "vitest";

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

// Plain objects: the hoisted vi.mock factories of the index page test use them
const HYBRID_RENDERING_VIEW_STUB = {
  name: "HybridRenderingViewStub",
  template: "<div data-testid='hybridRenderingViewStub'><slot name='ui' /></div>",
};

const VIEWER_UI_STUB = {
  name: "ViewerUIStub",
  props: ["displayMenu", "containerWidth", "containerHeight"],
  emits: ["show-menu"],
  template: "<div data-testid='viewerUiStub' />",
};

// To call in beforeEach. Requires the test file to vi.mock the external stores, auth, color theme and extensions modules
function mockAppLauncherDependencies(status: MicroserviceStatus, isAutoLoginPending = false): void {
  // oxlint-disable-next-line no-unsafe-type-assertion -- partial store: the launcher only reads its status
  vi.mocked(getInfraStore).mockReturnValue({ status } as unknown as ReturnType<
    typeof getInfraStore
  >);
  // oxlint-disable-next-line no-unsafe-type-assertion -- partial composable: no user is logged in
  vi.mocked(useAuth).mockReturnValue({
    isUserAuthenticated: computed(() => false),
    isAutoLoginPending: ref(isAutoLoginPending),
    user: ref<undefined>(undefined),
  } as unknown as ReturnType<typeof useAuth>);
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
  HYBRID_RENDERING_VIEW_STUB,
  LAUNCHER_STUB,
  NUXT_PAGE_STUB,
  VIEWER_UI_STUB,
  mockAppLauncherDependencies,
};
