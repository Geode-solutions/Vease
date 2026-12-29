// Third party imports
import { beforeEach, describe, expect, test, vi } from "vitest";

// Local imports
import { HEADERS_BY_MODE, startInstance } from "@vease_tests/utils/instance_token_modes";
import { mountWithPlugins, setupActivePinia } from "@vease_tests/utils";
import DefaultLayout from "@vease/layouts/default.vue";
import { setIsAppReady } from "@ogw_shared/scripts";
import { useAppStore } from "@ogw_front/stores/app";
import type { useAuth } from "@vease/composables/auth";

vi.setConfig({ testTimeout: 10_000 });

vi.mock(import("@ogw_shared/scripts"), async (importOriginal) => ({
  ...(await importOriginal()),
  setIsAppReady: vi.fn<typeof setIsAppReady>().mockResolvedValue(undefined),
}));

vi.mock(import("@vease/composables/auth"), () => ({
  // oxlint-disable-next-line no-unsafe-type-assertion -- the layout only uses autoLogin
  useAuth: (() => ({ autoLogin: vi.fn<() => void>() })) as unknown as typeof useAuth,
}));

const LAYOUT_STUBS = {
  AppDrawers: true,
  AppLauncher: true,
  AppOverlays: true,
  GlassCard: true,
  MainNavigation: true,
  MicroservicesBusyIndicator: true,
};

describe("the default layout", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setupActivePinia();
  });

  test.each(HEADERS_BY_MODE)(
    "tells the app server it is ready with the headers $headers in $mode mode",
    ({ mode, headers }) => {
      startInstance(mode);

      mountWithPlugins(DefaultLayout, { global: { stubs: LAYOUT_STUBS } });

      expect(setIsAppReady).toHaveBeenCalledExactlyOnceWith(useAppStore().base_url, true, headers);
    },
  );
});
