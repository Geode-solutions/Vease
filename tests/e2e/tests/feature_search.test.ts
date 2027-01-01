// Third party imports
import { expect } from "@playwright/test";

// Local imports
import {
  type AppFeature,
  appFeatures,
  chooseInSearch,
  deadEnds,
  hideFeatureMarks,
  showFeatureDots,
} from "@vease_tests/utils/feature_search";
import { brepGeodeObjectType, structuralModelGeodeObjectType } from "#ogw_e2e/constants.js";
import { getViewerView, setViewersLayout } from "#ogw_e2e/viewers.js";
import { loadOgwTestDatas, loadVeaseTestDatas } from "@vease_tests/utils/load";
import { navigateToDataManagerPage, navigateToViewerPage } from "@vease_tests/utils/navigate";
import { linkOwnedCloudProject } from "@vease_tests/utils/cloud_projects";
import { openModelComponentsTree } from "#ogw_e2e/object_trees/model_components_object_tree.js";
import { setSceneOrientationWidget } from "#ogw_e2e/scene_interaction.js";
import { test } from "@vease_tests/utils/fixtures";

// Constants
const BREP_FILE = "test.og_brep";
const MODEL_NAME = "test";
// Two models, for the button of all the model trees. The first one has physical properties
const OTHER_MODELS = [
  { file: "test_physical_properties.og_brep", type: brepGeodeObjectType },
  { file: "test.og_strm", type: structuralModelGeodeObjectType },
];
const RULER = { id: "viewerTools.ruler", name: "Ruler" };
const SECOND_VIEWER = 1;
const EVERY_FEATURE_TIMEOUT_MS = 180_000;

test.use({ suiteId: import.meta.url });

test.describe.configure({ mode: "serial" });

test.skip(
  ({ mode }) => mode !== "BROWSER",
  "The search is the same, and the import of a project opens a dialog of the system",
);

const pageErrors: string[] = [];
let missing: AppFeature[] = [];

test("the features open from the search, or the way to them stands out", async ({ window }) => {
  test.setTimeout(EVERY_FEATURE_TIMEOUT_MS);

  window.on("pageerror", (error) => pageErrors.push(error.message));
  // Without a listener, the import of a project would wait for a file
  window.on("filechooser", () => undefined);
  await loadVeaseTestDatas(window, [BREP_FILE]);
  await setSceneOrientationWidget(window, "Compass");
  await showFeatureDots(window);

  missing = await deadEnds(window, await appFeatures(window));
  await hideFeatureMarks(window);
  await navigateToDataManagerPage(window);

  expect(pageErrors).toStrictEqual([]);
});

// The search has hidden the first object, to try the visibility
test("the other ones do with several viewers and models", async ({ window }) => {
  test.setTimeout(EVERY_FEATURE_TIMEOUT_MS);

  await navigateToViewerPage(window);
  await setViewersLayout(window, 1);
  for (const { file, type } of OTHER_MODELS) {
    // oxlint-disable-next-line no-await-in-loop
    await loadOgwTestDatas(window, [file]);
    // oxlint-disable-next-line no-await-in-loop
    await openModelComponentsTree(window, type, MODEL_NAME);
  }
  await setViewersLayout(window, 2);
  // To share it
  await linkOwnedCloudProject(window);
  await showFeatureDots(window);

  missing = await deadEnds(window, missing);
  await hideFeatureMarks(window);
  await navigateToDataManagerPage(window);

  expect(missing).toStrictEqual([]);
  expect(pageErrors).toStrictEqual([]);
});

test("the user chooses the viewer of a tool", async ({ window }) => {
  await navigateToViewerPage(window);
  await setViewersLayout(window, 2);
  await navigateToDataManagerPage(window);
  await chooseInSearch(window, RULER);
  const highlighted = window.locator("[data-feature][class*='highlighted']");
  const activeRulers = window.getByTestId("rulerActiveChip");

  await expect(highlighted).toHaveCount(2);
  await expect(activeRulers).toHaveCount(0);

  const secondViewer = getViewerView(window, SECOND_VIEWER);
  await secondViewer
    .locator("button", { has: window.locator(`[data-feature='${RULER.id}']`) })
    .click();

  await expect(highlighted).toHaveCount(0);
  await expect(secondViewer.getByTestId("rulerActiveChip")).toBeVisible();
  await expect(activeRulers).toHaveCount(1);
});
