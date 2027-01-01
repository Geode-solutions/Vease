import { FEATURES, FEATURE_PLACES } from "#build/features";
import { LANGUAGE_CODES, type LocaleCode } from "@ogw_shared/languages";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { isInContextMenu, placeOf } from "@vease/utils/feature_places";
import { enclosingTargets } from "@ogw_front/utils/feature_ids";
import path from "node:path";
import { readMessages } from "@geode/opengeodeweb-front/modules/features/feature_texts.ts";
import { registerAppFeatures } from "@vease_tests/utils/feature_harness";
import { setupActivePinia } from "@vease_tests/utils";
import { useFeaturePlaceTexts } from "@vease/composables/feature_place_texts";
import { useFeaturesStore } from "@ogw_front/stores/features";

vi.setConfig({ testTimeout: 10_000 });

const NAME = "Ruler";
const PACKAGE = path.resolve(import.meta.dirname, "../../..");

function keysOf(texts: unknown): string[] {
  if (typeof texts !== "object" || texts === null) {
    return [""];
  }
  return Object.entries(texts).flatMap(([key, value]) =>
    keysOf(value).map((inner) => `${key}.${inner}`),
  );
}

function placeKeys(locale: LocaleCode): string[] {
  return keysOf(readMessages(PACKAGE, locale)).filter((key) => key.startsWith("featurePlaces."));
}

describe("the places of the features", () => {
  beforeEach(() => {
    setupActivePinia();
    registerAppFeatures();
  });

  test.each([
    ["dataStyle.width", true],
    ["scene.background", true],
    ["viewers.two", false],
  ])("%s in the menu of a right click: %s", (id, expected) => {
    expect(isInContextMenu(id)).toBe(expected);
  });

  test.each([
    ["on the page that is open", "dataManager.focus", "/data_manager", { page: "/data_manager" }],
    ["on its page rather than in a window", "dataManager.focus", "/", { page: "/data_manager" }],
    ["on the main page", "viewerTools.ruler", "/data_manager", { page: "/" }],
    ["in a panel, on any page", "import.files", "/infos", { page: "/infos", panel: "showStepper" }],
    ["on the main page when only a viewer shows it", "viewers.sync", "/infos", { page: "/" }],
    [
      "on the main page for a tool the build does not know",
      "create.fault",
      "/infos",
      { page: "/" },
    ],
  ])("is %s", (_place, id, route, place) => {
    expect(placeOf(id, route)).toStrictEqual(place);
  });

  test.each([
    ["create.point", "behind the button “Create”, in the top bar"],
    ["viewers.two", "behind the button “Choose the number of viewers”, in the top bar"],
    ["viewers.sync", "in the top bar"],
    ["project.share", "in the menu “Project”, in the top bar"],
  ])("says where the button of %s is", (id, place) => {
    expect(useFeaturePlaceTexts().placeText(id)).toBe(place);
  });

  test.each([
    ["viewers.two", "already laid out this way: Ruler"],
    ["viewers.link", "Show several viewers to use this feature: Ruler"],
    ["dataManager.focus", "Import an object to use this feature: Ruler"],
    ["objectTree.sort", "Import an object, or show one in the view, to use this feature: Ruler"],
    ["view.compass", "Right-click the background of the view and choose the compass"],
    ["project.share", "Save the project to the cloud, or open one of your cloud projects"],
    ["viewerTools.ruler", "Open a viewer to use this feature: Ruler"],
  ])("says why the button of %s is missing", (id, message) => {
    expect(useFeaturePlaceTexts().missingButtonText(id, NAME)).toContain(message);
  });

  test("a feature in the menu of another group is where this menu is", () => {
    useFeaturesStore().register([{ id: "share.link", menus: ["project"] }]);

    expect(useFeaturePlaceTexts().placeText("share.link")).toBe(
      useFeaturePlaceTexts().placeText("project.export"),
    );
  });

  test("the build finds the page or the panel of every feature", () => {
    const unplaced = FEATURES.map(({ id }) => id).filter((id) => FEATURE_PLACES[id] === undefined);

    expect(unplaced).toStrictEqual([]);
  });

  test("every feature has its place", () => {
    const { placeText } = useFeaturePlaceTexts();

    const withoutPlace = useFeaturesStore()
      .features.map(({ id }) => id)
      .filter((id) => placeText(id) === "");

    expect(withoutPlace).toStrictEqual([]);
  });

  // Vue-i18n shows the English text instead of a missing one, without a word
  test.each(LANGUAGE_CODES)("the places have all their texts in %s", (locale) => {
    expect(placeKeys(locale)).toStrictEqual(placeKeys("en"));
  });

  test("no place is left from a group that is gone", () => {
    const places = useFeaturesStore()
      .features.flatMap(({ id }) => enclosingTargets(id))
      .map((target) => `featurePlaces.${target}.`);

    const unused = placeKeys("en").filter((key) => !places.some((place) => key.startsWith(place)));

    expect(unused).toStrictEqual([]);
  });
});
