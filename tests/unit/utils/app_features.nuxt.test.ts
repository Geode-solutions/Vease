import { APP_FEATURES, toolFeature } from "@vease/utils/app_features";
import { demoFeatures, demoFile, demoFiles } from "@vease_tests/demos/demo_files";
import { describe, expect, test, vi } from "vitest";
import {
  featuresWithTexts,
  missingFeatureTexts,
  readMessages,
} from "@geode/opengeodeweb-front/modules/features/feature_texts.ts";
import { LANGUAGE_CODES } from "@ogw_shared/languages";
import { TOOLS } from "@vease/utils/create_tools";
import { createRequire } from "node:module";
import { featureGroup } from "@ogw_front/utils/feature_ids";
import fs from "node:fs";
import path from "node:path";
import { useFeatureTexts } from "@ogw_front/composables/feature_texts";

vi.setConfig({ testTimeout: 10_000 });

const PACKAGE = path.resolve(import.meta.dirname, "../../..");
const APP_DIRECTORY = path.join(PACKAGE, "app");
const FRONT_PACKAGE = path.dirname(
  createRequire(import.meta.url).resolve("@geode/opengeodeweb-front/package.json"),
);
const PACKAGES = [PACKAGE, FRONT_PACKAGE];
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
  test("every feature has a demo, and every demo a feature", () => {
    expect(demoFeatures().toSorted()).toStrictEqual(ids.toSorted());
  });

  test("the file of a demo is named after its feature", () => {
    expect(demoFiles().toSorted()).toStrictEqual(ids.map((id) => demoFile(id)).toSorted());
  });

  test.each(LANGUAGE_CODES)("every feature has its texts in %s", (locale) => {
    const { featureText } = useFeatureTexts();
    const [missing = [], missingInFront = []] = PACKAGES.map((directory) =>
      missingFeatureTexts(features, readMessages(directory, locale)),
    );
    const sameTexts = features.filter((feature) => {
      const { summary, description } = featureText(feature, locale);
      return description === summary;
    });

    expect(missing.filter((key) => missingInFront.includes(key))).toStrictEqual([]);
    expect(sameTexts).toStrictEqual([]);
  });

  // Otherwise the build does not see its button
  test("every text is the one of a feature", () => {
    const withTexts = PACKAGES.flatMap((directory) =>
      featuresWithTexts(readMessages(directory, "en")),
    );

    expect(withTexts.toSorted()).toStrictEqual(ids.toSorted());
  });

  test("a tool of an extension without a title is named after its id", () => {
    const tool = { id: "Fault", extensionPath: "/extensions/faults", component: {} };

    expect(toolFeature(tool)).toMatchObject({ id: "create.fault", text: { name: "Fault" } });
  });

  test("the buttons that open a menu name a group that has features", () => {
    const groups = openedGroups();

    expect(groups).toContain("create");
    expect(ids.map((id) => featureGroup(id))).toStrictEqual(expect.arrayContaining(groups));
  });
});
