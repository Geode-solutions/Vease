import {
  RESULT_PREFIX,
  mountSearch,
  registerAppFeatures,
  searchFor,
} from "@vease_tests/utils/feature_harness";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { flushPromises } from "@vue/test-utils";
import type { getInfraStore } from "@vease/utils/external_stores";
import { mockInfraStore } from "@vease_tests/utils/top_bar_harness";
import { setupActivePinia } from "@vease_tests/utils";
import { useFeaturesStore } from "@ogw_front/stores/features";
import { useFeedbackStore } from "@ogw_front/stores/feedback";
import { useUserInterfaceStore } from "@vease/stores/user_interface";
import { useViewersStore } from "@ogw_front/stores/viewers";

vi.setConfig({ testTimeout: 10_000 });

vi.mock(import("@vease/utils/external_stores"), () => ({
  getInfraStore: vi.fn<typeof getInfraStore>(),
}));

describe("the feature chosen in the search", () => {
  beforeEach(() => {
    localStorage.clear();
    setupActivePinia();
    mockInfraStore(true);
    registerAppFeatures();
  });

  test("opens the menu of a feature that is in one", async () => {
    const wrapper = await mountSearch();
    const featuresStore = useFeaturesStore();
    const onClick = vi.fn<() => void>();
    const opener = document.createElement("button");
    const choice = document.createElement("button");
    choice.addEventListener("click", onClick);
    opener.addEventListener("click", () => {
      featuresStore.addButton("highlight.cells", choice);
    });
    featuresStore.addButton("highlight", opener);

    await searchFor(wrapper, "highlight cells");
    await wrapper.find(`[data-testid='${RESULT_PREFIX}highlight.cells']`).trigger("click");

    await vi.waitFor(() => {
      expect(onClick).toHaveBeenCalledWith(expect.any(Event));
    });

    wrapper.unmount();
  });

  test("shows the way to a setting of the menu of an object", async () => {
    const wrapper = await mountSearch();
    const featuresStore = useFeaturesStore();

    await searchFor(wrapper, "edge width");
    await wrapper.find(`[data-testid='${RESULT_PREFIX}dataStyle.width']`).trigger("click");
    await vi.waitFor(() => {
      expect(featuresStore.highlighted).toBe("dataStyle.width");
    });

    expect(useFeedbackStore().feedbacks[0]?.description).toContain("Edge width");

    wrapper.unmount();
  });

  test("shows the button of a row without clicking it, for the user to choose the object", async () => {
    const wrapper = await mountSearch();
    const featuresStore = useFeaturesStore();
    const onClick = vi.fn<() => void>();
    const button = document.createElement("button");
    button.addEventListener("click", onClick);
    featuresStore.addButton("objectTree.focus", button);

    await searchFor(wrapper, "focus on an object");
    await wrapper.find(`[data-testid='${RESULT_PREFIX}objectTree.focus']`).trigger("click");
    await vi.waitFor(() => {
      expect(featuresStore.highlighted).toBe("objectTree.focus");
    });

    expect(onClick).not.toHaveBeenCalled();

    wrapper.unmount();
  });

  test.each(["viewerTools.ruler", "viewerTools"])(
    "shows the button of every viewer without clicking one: %s",
    async (target) => {
      const wrapper = await mountSearch();
      const featuresStore = useFeaturesStore();
      const onClick = vi.fn<() => void>();
      for (const button of [document.createElement("button"), document.createElement("button")]) {
        button.addEventListener("click", onClick);
        featuresStore.addButton(target, button);
      }

      await searchFor(wrapper, "ruler");
      await wrapper.find(`[data-testid='${RESULT_PREFIX}viewerTools.ruler']`).trigger("click");
      await vi.waitFor(() => {
        expect(featuresStore.highlighted).toBe("viewerTools.ruler");
      });

      expect(onClick).not.toHaveBeenCalled();
      expect(useFeedbackStore().feedbacks).toStrictEqual([]);

      wrapper.unmount();
    },
  );

  test("a new feature does not stop the way to the chosen one", async () => {
    const wrapper = await mountSearch();
    const featuresStore = useFeaturesStore();
    await searchFor(wrapper, "edge width");
    await wrapper.find(`[data-testid='${RESULT_PREFIX}dataStyle.width']`).trigger("click");
    await vi.waitFor(() => {
      expect(featuresStore.highlighted).toBe("dataStyle.width");
    });

    featuresStore.register([{ id: "create.fault", text: { name: "Fault" } }]);
    await flushPromises();

    expect(featuresStore.highlighted).toBe("dataStyle.width");

    wrapper.unmount();
  });

  test("says that a layout is the current one without opening the menu of the layouts", async () => {
    const wrapper = await mountSearch();
    const onClick = vi.fn<() => void>();
    const opener = document.createElement("button");
    opener.addEventListener("click", onClick);
    useFeaturesStore().addButton("viewers", opener);
    useViewersStore().viewers = [{ id: "viewer_1", name: "Viewer 1", view_id: "1" }];

    await searchFor(wrapper, "one viewer");
    await wrapper.find(`[data-testid='${RESULT_PREFIX}viewers.one']`).trigger("click");
    await vi.waitFor(() => {
      expect(useFeedbackStore().feedbacks[0]?.description).toContain("already laid out this way");
    });

    expect(onClick).not.toHaveBeenCalled();

    wrapper.unmount();
  });

  test("opens the panel of a feature without closing it when it is already open", async () => {
    const wrapper = await mountSearch();
    const userInterfaceStore = useUserInterfaceStore();
    const onClick = vi.fn<() => void>();
    const opener = document.createElement("button");
    opener.addEventListener("click", onClick);
    useFeaturesStore().addButton("import", opener);

    async function chooseImport(): Promise<void> {
      await searchFor(wrapper, "import files");
      await wrapper.find(`[data-testid='${RESULT_PREFIX}import.files']`).trigger("click");
      await flushPromises();
    }

    await chooseImport();

    expect(userInterfaceStore.showStepper).toBe(true);

    await chooseImport();

    expect(userInterfaceStore.showStepper).toBe(true);
    expect(onClick).not.toHaveBeenCalled();
    expect(useFeedbackStore().feedbacks).toStrictEqual([]);

    wrapper.unmount();
  });

  test("clicks the button that appears in the panel of its feature", async () => {
    const wrapper = await mountSearch();
    const onClick = vi.fn<() => void>();
    const button = document.createElement("button");
    button.addEventListener("click", onClick);
    watch(
      () => useUserInterfaceStore().showStepper,
      () => {
        useFeaturesStore().addButton("import.files", button);
      },
    );

    await searchFor(wrapper, "import files");
    await wrapper.find(`[data-testid='${RESULT_PREFIX}import.files']`).trigger("click");

    await vi.waitFor(() => {
      expect(onClick).toHaveBeenCalledWith(expect.any(Event));
    });

    wrapper.unmount();
  });

  test("shows what is already open without closing it", async () => {
    const wrapper = await mountSearch();
    const featuresStore = useFeaturesStore();
    const onClick = vi.fn<() => void>();
    const button = document.createElement("button");
    button.setAttribute("aria-pressed", "true");
    button.addEventListener("click", onClick);
    featuresStore.addButton("viewerTools.ruler", button);

    await searchFor(wrapper, "ruler");
    await wrapper.find(`[data-testid='${RESULT_PREFIX}viewerTools.ruler']`).trigger("click");
    await vi.waitFor(() => {
      expect(featuresStore.highlighted).toBe("viewerTools.ruler");
    });

    expect(onClick).not.toHaveBeenCalled();

    wrapper.unmount();
  });
});
