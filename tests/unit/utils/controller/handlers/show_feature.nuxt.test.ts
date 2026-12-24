import { beforeEach, describe, expect, test, vi } from "vitest";
import { controllerHandlers } from "@vease/utils/controller/index";
import { expectRouteResponse } from "@vease_tests/utils/route_response";
import { mockNuxtImport } from "@nuxt/test-utils/runtime";
import { registerAppFeatures } from "@vease_tests/utils/feature_harness";
import { setupActivePinia } from "@vease_tests/utils";
import { useFeaturesStore } from "@ogw_front/stores/features";

vi.setConfig({ testTimeout: 10_000 });

const { navigateToMock } = vi.hoisted(() => ({
  navigateToMock: vi.fn<(path: string) => Promise<void>>(),
}));
mockNuxtImport("navigateTo", () => navigateToMock);

const RULER = "viewerTools.ruler";
const WIDTH = "dataStyle.width";

async function showFeature(featureId: string, mode: string): Promise<unknown> {
  const shown = await controllerHandlers["show-feature"]?.({ featureId, mode });
  return shown;
}

describe("the show-feature controller handler", () => {
  beforeEach(() => {
    localStorage.clear();
    setupActivePinia();
    registerAppFeatures();
  });

  test("makes the button of the feature stand out", async () => {
    const featuresStore = useFeaturesStore();
    featuresStore.addButton(RULER, document.createElement("button"));

    const shown = await showFeature(RULER, "highlight");

    expect(shown).toMatchObject({ name: "Ruler", isOnPage: true });
    expect(featuresStore.highlighted).toBe(RULER);

    expectRouteResponse("interface/show_feature", shown);
  });

  test("says that the menu of an object must be opened first", async () => {
    const shown = await showFeature(WIDTH, "highlight");

    expect(shown).toMatchObject({
      place: expect.stringContaining("right click") as unknown,
      isOnPage: false,
    });
    expect(useFeaturesStore().highlighted).toBe(WIDTH);
  });

  test("plays the video of the feature over the app", async () => {
    const shown = await showFeature(RULER, "video");

    expect(shown).toMatchObject({ name: "Ruler" });
    expect(useFeaturesStore().enlargedVideo).toStrictEqual({ feature: RULER, start: 0 });
  });

  test("refuses the video of a feature that has none", async () => {
    useFeaturesStore().register([{ id: "create.fault", text: { name: "Fault" } }]);

    await expect(showFeature("create.fault", "video")).rejects.toThrow("no video");
  });

  test("lists the features for an unknown one", async () => {
    await expect(showFeature("scissors", "video")).rejects.toThrow(RULER);
  });
});
