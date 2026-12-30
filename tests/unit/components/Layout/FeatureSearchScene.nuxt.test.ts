import {
  RESULT_PREFIX,
  mountSearch,
  registerAppFeatures,
  searchFor,
} from "@vease_tests/utils/feature_harness";
import { beforeEach, describe, expect, test, vi } from "vitest";
import type { getInfraStore } from "@vease/utils/external_stores";
import { mockInfraStore } from "@vease_tests/utils/top_bar_harness";
import { setupActivePinia } from "@vease_tests/utils";
import { useFeaturesStore } from "@ogw_front/stores/features";
import { useFeedbackStore } from "@ogw_front/stores/feedback";
import { useMenuStore } from "@ogw_front/stores/menu";
import { useViewersStore } from "@ogw_front/stores/viewers";

vi.setConfig({ testTimeout: 10_000 });

vi.mock(import("@vease/utils/external_stores"), () => ({
  getInfraStore: vi.fn<typeof getInfraStore>(),
}));

describe("a setting of the scene chosen in the search", () => {
  beforeEach(() => {
    localStorage.clear();
    setupActivePinia();
    mockInfraStore(true);
    registerAppFeatures();
  });

  test("opens the menu of the scene on the setting", async () => {
    const wrapper = await mountSearch();
    const featuresStore = useFeaturesStore();
    const menuStore = useMenuStore();
    useViewersStore().viewers = [{ id: "viewer_1", name: "Viewer 1", view_id: "1" }];

    await searchFor(wrapper, "background color");
    await wrapper.find(`[data-testid='${RESULT_PREFIX}scene.background']`).trigger("click");
    await vi.waitFor(() => {
      expect(menuStore.scene_menu_request).toStrictEqual({
        viewer_id: "viewer_1",
        feature: "scene.background",
      });
    });
    featuresStore.addButton("scene.background", document.createElement("div"));
    await vi.waitFor(() => {
      expect(featuresStore.highlighted).toBe("scene.background");
    });

    expect(menuStore.scene_menu_request).toBeUndefined();
    expect(useFeedbackStore().feedbacks).toStrictEqual([]);

    wrapper.unmount();
  });

  test("lets the user choose the viewer of a setting of the scene", async () => {
    const wrapper = await mountSearch();
    useViewersStore().viewers = [
      { id: "viewer_1", name: "Viewer 1", view_id: "1" },
      { id: "viewer_2", name: "Viewer 2", view_id: "2" },
    ];

    await searchFor(wrapper, "background color");
    await wrapper.find(`[data-testid='${RESULT_PREFIX}scene.background']`).trigger("click");
    await vi.waitFor(() => {
      expect(useFeedbackStore().feedbacks[0]?.description).toContain("Right-click the background");
    });

    expect(useMenuStore().scene_menu_request).toBeUndefined();

    wrapper.unmount();
  });
});
