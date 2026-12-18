import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { enableAutoUnmount, flushPromises } from "@vue/test-utils";
import { mountWithPlugins, setupActivePinia } from "@vease_tests/utils";
import DataManagerContent from "@vease/components/datamanager/DataManagerContent.vue";
import DataManagerHeader from "@vease/components/datamanager/DataManagerHeader.vue";
import { useExtensionsStore } from "@vease/stores/extensions";
import { useUserInterfaceStore } from "@vease/stores/user_interface";

vi.setConfig({ testTimeout: 10_000 });

// Vuetify renders the window items again one frame after their mount: a component left mounted by the last test would
// Render once the window is gone
enableAutoUnmount(afterEach);

describe("data manager content tabs", () => {
  beforeEach(() => {
    setupActivePinia();
  });

  test("shows the data tab when the extension of the open tab is disabled", async () => {
    // The extension is read when the tabs are listed: disabling it hides its tab
    const enabled = ref(true);
    function isEnabled(): boolean {
      return enabled.value;
    }
    vi.mocked(useExtensionsStore().getExtensionEnabled).mockImplementation(isEnabled);
    useUserInterfaceStore().registerDataManagerTab({
      id: "tags",
      component: markRaw({ template: "<div />" }),
      extensionId: "extension",
    });
    const wrapper = mountWithPlugins(DataManagerContent);
    const header = wrapper.findComponent(DataManagerHeader);
    header.vm.$emit("update:activeTab", "tags");
    await flushPromises();

    expect(header.props("activeTab")).toBe("tags");

    enabled.value = false;
    await flushPromises();

    expect(header.props("tabs")).toStrictEqual([]);
    expect(header.props("activeTab")).toBe("data");
  });
});
