import { APP_FEATURES, DEMOS, toolFeature } from "@vease/utils/app_features";
import { describe, expect, test, vi } from "vitest";
import type { FeatureId } from "@ogw_front/types/features";
import { TOOLS } from "@vease/utils/create_tools";
import { demoNames } from "@vease_tests/demos/demo_files";
import { featureGroup } from "@ogw_front/utils/feature_ids";
import fs from "node:fs";
import path from "node:path";
import { useFeatureTexts } from "@ogw_front/composables/feature_texts";

vi.setConfig({ testTimeout: 10_000 });

// The features that have no demo on purpose, each with its reason
const WITHOUT_DEMO: FeatureId[] = [];

const LOCALES = ["en", "fr"] as const;
const APP_DIRECTORY = path.resolve(import.meta.dirname, "../../../app");
const features = [...APP_FEATURES, ...TOOLS.map((tool) => toolFeature(tool))];
const ids = features.map(({ id }) => id);

// The groups the buttons of Vease open: <InfoTooltip opens="create" />
function openedGroups(): string[] {
  return fs
    .globSync("**/*.vue", { cwd: APP_DIRECTORY })
    .flatMap((file) =>
      [
        ...fs
          .readFileSync(path.join(APP_DIRECTORY, file), "utf8")
          .matchAll(/ opens="(?<group>\w+)"/gu),
      ].map((match) => match.groups?.group ?? ""),
    );
}

describe("the features of Vease", () => {
  test("every feature has a demo, unless it is excluded here", () => {
    const withoutDemo = features.filter(({ videos }) => videos === undefined).map(({ id }) => id);

    expect(withoutDemo).toStrictEqual(WITHOUT_DEMO);
    expect(ids).toStrictEqual(expect.arrayContaining(Object.keys(DEMOS)));
  });

  test("the videos of the cards are the ones the demos record", () => {
    expect(new Set(Object.values(DEMOS))).toStrictEqual(new Set(demoNames()));
  });

  test.each(LOCALES)("every feature has its texts in %s", (locale) => {
    const { featureText } = useFeatureTexts();

    for (const feature of features) {
      const { name, summary, description, keywords } = featureText(feature, locale);

      expect([name, summary, description, ...keywords].join(" ")).not.toContain("features.");
      expect(description).not.toBe(summary);
    }
  });

  test("the buttons that open a menu name a group that has features", () => {
    const groups = openedGroups();

    expect(groups).toContain("create");
    expect(ids.map((id) => featureGroup(id))).toStrictEqual(expect.arrayContaining(groups));
  });
});
