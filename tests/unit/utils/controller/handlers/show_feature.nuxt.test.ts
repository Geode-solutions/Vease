import { beforeEach, describe, expect, test, vi } from "vitest";
import { controllerHandlers } from "@vease/utils/controller/index";
import { expectRouteResponse } from "@vease_tests/utils/route_response";
import { mockNuxtImport } from "@nuxt/test-utils/runtime";
import { registerAppFeatures } from "@vease_tests/utils/feature_harness";
import { setupActivePinia } from "@vease_tests/utils";
import { useFeaturesStore } from "@ogw_front/stores/features";
import { useViewersStore } from "@ogw_front/stores/viewers";

vi.setConfig({ testTimeout: 10_000 });

const { navigateToMock } = vi.hoisted(() => ({
  navigateToMock: vi.fn<(path: string) => Promise<void>>(),
}));
mockNuxtImport("navigateTo", () => navigateToMock);

const RULER = "viewerTools.ruler";
const WIDTH = "dataStyle.width";
const FAULT = "create.fault";
const TWO_VIEWERS = "viewers.two";
const ENGLISH = "en";
const FRENCH = "fr";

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

  test("refuses to point at the layout of the viewers already shown", async () => {
    const featuresStore = useFeaturesStore();
    featuresStore.addButton("viewers", document.createElement("button"));
    useViewersStore().viewers = [
      { id: "viewer_1", name: "Viewer 1", view_id: "1" },
      { id: "viewer_2", name: "Viewer 2", view_id: "2" },
    ];

    await expect(showFeature(TWO_VIEWERS, "highlight")).rejects.toThrow("already the layout");
    expect(featuresStore.highlighted).toBeUndefined();
  });

  test("points at another layout of the viewers", async () => {
    const featuresStore = useFeaturesStore();
    featuresStore.addButton("viewers", document.createElement("button"));
    useViewersStore().viewers = [{ id: "viewer_1", name: "Viewer 1", view_id: "1" }];

    await expect(showFeature(TWO_VIEWERS, "highlight")).resolves.toMatchObject({ isOnPage: true });
    expect(featuresStore.highlighted).toBe(TWO_VIEWERS);
  });

  test("plays the video of the feature over the app", async () => {
    useFeaturesStore().register([
      { id: FAULT, text: { name: "Fault" }, videos: { [ENGLISH]: { light: "/fault.webm" } } },
    ]);

    const shown = await showFeature(FAULT, "video");

    expect(shown).toMatchObject({ name: "Fault" });
    expect(useFeaturesStore().enlargedVideo).toStrictEqual({ feature: FAULT, start: 0 });
  });

  test("refuses the video of a feature whose demo is not recorded in this language", async () => {
    useFeaturesStore().register([
      { id: FAULT, text: { name: "Fault" }, videos: { [FRENCH]: { light: "/fault.webm" } } },
    ]);

    await expect(showFeature(FAULT, "video")).rejects.toThrow("no video");
  });

  test("lists the features for an unknown one", async () => {
    await expect(showFeature("scissors", "video")).rejects.toThrow(RULER);
  });
});
