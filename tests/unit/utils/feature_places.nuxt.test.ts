import { describe, expect, test, vi } from "vitest";
import { isInContextMenu, missingButtonMessage } from "@vease/utils/feature_places";
import { APP_FEATURES } from "@vease/utils/app_features";

vi.setConfig({ testTimeout: 10_000 });

const LOCALES = ["en", "fr"] as const;

describe("the places of the features", () => {
  test.each([
    ["dataStyle.width", true],
    ["scene.background", true],
    ["viewers.two", false],
  ])("%s in the menu of a right click: %s", (id, expected) => {
    expect(isInContextMenu(id)).toBe(expected);
  });

  test.each([
    ["viewers.two", "featureSearch.currentLayout"],
    ["viewers.sync", "featureSearch.singleViewer"],
    ["viewers.link", "featureSearch.singleViewer"],
  ])("says why the button of %s is missing", (id, message) => {
    expect(missingButtonMessage(id)).toBe(message);
  });

  test.each(LOCALES)("says in %s what to do when a button is missing", async (locale) => {
    const { $i18n } = useNuxtApp();
    await $i18n.loadLocaleMessages(locale);

    const missing = APP_FEATURES.map(({ id }) => missingButtonMessage(id)).filter(
      (message) => !$i18n.te(message, locale),
    );

    expect(missing).toStrictEqual([]);
  });
});
