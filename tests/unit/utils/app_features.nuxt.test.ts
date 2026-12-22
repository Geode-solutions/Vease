import { APP_FEATURES, RELEASES, toolFeature } from "@vease/utils/app_features";
import { describe, expect, test, vi } from "vitest";
import { TOOLS } from "@vease/utils/create_tools";
import { demoNames } from "@vease_tests/demos/demo_files";
import { useFeatureTexts } from "@ogw_front/composables/feature_texts";

vi.setConfig({ testTimeout: 10_000 });

const LOCALES = ["en", "fr"] as const;
const features = [...APP_FEATURES, ...TOOLS.map((tool) => toolFeature(tool))];

function shownDemos(): string[] {
  return Object.values(RELEASES).flatMap(({ demo }) => demo ?? []);
}

describe("the features of Vease", () => {
  test("every feature says the version that introduced it", () => {
    expect(features.map(({ id }) => id).toSorted()).toStrictEqual(Object.keys(RELEASES).toSorted());
  });

  test.each(LOCALES)("every feature has its texts in %s", (locale) => {
    const { featureText } = useFeatureTexts();

    for (const feature of features) {
      const { name, description, keywords } = featureText(feature, locale);

      expect([name, description, ...keywords].join(" ")).not.toContain("features.");
    }
  });

  test("the videos of the cards are the ones the demos record", () => {
    expect(new Set(shownDemos())).toStrictEqual(new Set(demoNames()));
  });
});
