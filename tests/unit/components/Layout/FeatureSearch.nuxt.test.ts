import {
  EXTENSION_PATH,
  EXTENSION_TOOL,
  RESULT_PREFIX,
  mountSearch,
  registerAppFeatures,
  resultIds,
  searchFor,
} from "@vease_tests/utils/feature_harness";
import { beforeEach, describe, expect, test, vi } from "vitest";
import type { getInfraStore } from "@vease/utils/external_stores";
import { mockInfraStore } from "@vease_tests/utils/top_bar_harness";
import { setupActivePinia } from "@vease_tests/utils";
import { useExtensionsStore } from "@vease/stores/extensions";
import { useFeaturesStore } from "@ogw_front/stores/features";
import { useFeedbackStore } from "@ogw_front/stores/feedback";
import { useUserInterfaceStore } from "@vease/stores/user_interface";

vi.setConfig({ testTimeout: 10_000 });

vi.mock(import("@vease/utils/external_stores"), () => ({
  getInfraStore: vi.fn<typeof getInfraStore>(),
}));

function focusedTestId(): string | undefined {
  const { activeElement } = document;
  return activeElement instanceof HTMLElement ? activeElement.dataset.testid : undefined;
}

describe("the search of the features", () => {
  beforeEach(() => {
    localStorage.clear();
    setupActivePinia();
    mockInfraStore(true);
    registerAppFeatures();
  });

  test.each([
    ["cut", "viewerTools.clippingPlanes"],
    ["couper", "viewerTools.clippingPlanes"],
    ["cliping", "viewerTools.clippingPlanes"],
    ["comment couper le modèle ?", "viewerTools.clippingPlanes"],
    ["how do I measure a distance", "viewerTools.ruler"],
    ["règle", "viewerTools.ruler"],
    ["regle", "viewerTools.ruler"],
    ["courbe", "create.curve"],
    ["mode sombre", "topBar.theme"],
    ["open a file", "import.files"],
    ["épaisseur", "dataStyle.width"],
    ["make it transparent", "dataStyle.opacity"],
  ])("%s finds %s first", async (query, expected) => {
    const wrapper = await mountSearch();

    await searchFor(wrapper, query);

    expect(resultIds(wrapper)[0]).toBe(expected);

    wrapper.unmount();
  });

  test("clicking a result clicks the button of the feature", async () => {
    const wrapper = await mountSearch();
    const button = document.createElement("button");
    const onClick = vi.fn<() => void>();
    button.addEventListener("click", onClick);
    useFeaturesStore().addButton("viewerTools.ruler", button);

    await searchFor(wrapper, "ruler");
    await wrapper.find(`[data-testid='${RESULT_PREFIX}viewerTools.ruler']`).trigger("click");

    expect(onClick).toHaveBeenCalledWith(expect.any(Event));

    wrapper.unmount();
  });

  test("opens a tool of the create tools panel", async () => {
    const wrapper = await mountSearch();
    const userInterfaceStore = useUserInterfaceStore();

    await searchFor(wrapper, "curve");
    await wrapper.find("input").trigger("keydown", { key: "Enter" });

    expect(userInterfaceStore.showCreateTools).toBe(true);
    expect(userInterfaceStore.openedObject).toStrictEqual({ toolId: "Curve" });

    wrapper.unmount();
  });

  test("highlights the button of the result under the mouse", async () => {
    const wrapper = await mountSearch();
    const featuresStore = useFeaturesStore();
    featuresStore.addButton("viewerTools.ruler", document.createElement("button"));
    await searchFor(wrapper, "ruler");
    const row = wrapper.find(`div:has(> [data-testid='${RESULT_PREFIX}viewerTools.ruler'])`);

    await row.trigger("mouseenter");

    expect(featuresStore.highlighted).toBe("viewerTools.ruler");

    await searchFor(wrapper, "zzzz");

    expect(featuresStore.highlighted).toBeUndefined();

    wrapper.unmount();
  });

  test("shows the card of a result, and stays open while the card is used", async () => {
    const wrapper = await mountSearch();
    await searchFor(wrapper, "ruler");

    await wrapper.find("[data-testid='featureSearchDetails-viewerTools.ruler']").trigger("click");
    const card = document.querySelector("[data-testid='featureCard']");

    expect(card?.textContent).toContain("Click two points");

    await wrapper.find("input").trigger("focusout", { relatedTarget: card });

    expect(resultIds(wrapper)).toContain("viewerTools.ruler");

    await wrapper.find("input").trigger("focusout", { relatedTarget: document.body });

    expect(resultIds(wrapper)).toStrictEqual([]);

    wrapper.unmount();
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

  test("the results are reached with the arrows and closed with Escape", async () => {
    const wrapper = await mountSearch();
    await searchFor(wrapper, "ruler");

    await wrapper.find("input").trigger("keydown", { key: "ArrowDown" });

    expect(focusedTestId()).toBe(`${RESULT_PREFIX}viewerTools.ruler`);

    await wrapper.find("input").trigger("keydown", { key: "Escape" });

    expect(resultIds(wrapper)).toStrictEqual([]);

    wrapper.unmount();
  });

  test("a feature cannot be opened before Vease has started", async () => {
    mockInfraStore(false);
    const wrapper = await mountSearch();

    await searchFor(wrapper, "import");
    await wrapper.find(`[data-testid='${RESULT_PREFIX}import.files']`).trigger("click");

    expect(useUserInterfaceStore().showStepper).toBe(false);
    expect(wrapper.text()).toContain("Available once Vease has started");

    wrapper.unmount();
  });

  test("the question without result goes to the chat", async () => {
    const wrapper = await mountSearch();

    await searchFor(wrapper, "seismic inversion");
    await wrapper.find("[data-testid='featureSearchAskAI']").trigger("click");

    expect(useUserInterfaceStore().showChatPiP).toBe(true);
    expect(useUserInterfaceStore().chatDraft).toBe("seismic inversion");

    wrapper.unmount();
  });

  test("the tools of an extension are found while it is enabled", async () => {
    const enabled = vi.spyOn(useExtensionsStore(), "getExtensionEnabled").mockReturnValue(true);
    useUserInterfaceStore().registerToolComponent(EXTENSION_TOOL, EXTENSION_PATH);
    const wrapper = await mountSearch();

    await searchFor(wrapper, "faille");

    expect(resultIds(wrapper)[0]).toBe("create.fault");

    wrapper.unmount();
    enabled.mockReturnValue(false);
    useUserInterfaceStore().unregisterToolsByExtension("");
    useUserInterfaceStore().registerToolComponent(EXTENSION_TOOL, EXTENSION_PATH);
    const nextWrapper = await mountSearch();
    await searchFor(nextWrapper, "faille");

    expect(resultIds(nextWrapper)).not.toContain("create.fault");

    nextWrapper.unmount();
  });
});
