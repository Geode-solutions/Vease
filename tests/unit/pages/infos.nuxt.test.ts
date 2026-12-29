// Third party imports
import { beforeEach, describe, expect, test, vi } from "vitest";

// Local imports
import { mountWithPlugins, setupActivePinia } from "@vease_tests/utils";
import InfosPage from "@vease/pages/infos.vue";
import { appMode } from "@ogw_shared/app_mode";
import { startInstance } from "@vease_tests/utils/instance_token_modes";
import { useBackStore } from "@ogw_front/stores/back";

vi.setConfig({ testTimeout: 10_000 });

describe("infos page", () => {
  beforeEach(() => {
    setupActivePinia();
    // The page asks the back for the versions of its packages
    vi.spyOn(useBackStore(), "request").mockResolvedValue(undefined);
  });

  test.each([
    { mode: appMode.CLOUD, shown: true },
    { mode: appMode.BROWSER, shown: false },
  ])("shows the external access card in $mode mode: $shown", ({ mode, shown }) => {
    startInstance(mode);

    const wrapper = mountWithPlugins(InfosPage);

    expect(wrapper.find("[data-testid='externalAccess']").exists()).toBe(shown);
  });
});
