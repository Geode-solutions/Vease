// Node imports

// Local imports
import {
  brepGeodeObjectType,
  pointSetGeodeObjectType,
  polygonalSurfaceGeodeObjectType,
} from "#ogw_e2e/constants.js";
import {
  clickdeleteDataButton,
  confirmDelete,
  confirmRename,
  expandDataManagerPiP,
  focusRowItem,
  isolateRowItem,
  openDataManagerPiP,
  openRenameByButton,
  openRenameByName,
  toggleRowVisibility,
} from "@vease_tests/utils/data_manager";
import { closeFeedbackSnackbar, moveMouseOutOfTheWay } from "#ogw_e2e/viewer_interaction.js";
import { expandMainObjectTree } from "#ogw_e2e/object_trees/main_object_tree.js";
import { loadVeaseTestDatas } from "@vease_tests/utils/load";
import { navigateToDataManagerPage } from "@vease_tests/utils/navigate";
import { test } from "@vease_tests/utils/fixtures";
import { waitForActionSettled } from "#ogw_e2e/wait_for_action_settled.js";

// Constants
const BREP_FILE = "test.og_brep";
const POLYGONAL_SURFACE_FILE = "test.og_psf3d";
const POINTSET_FILE = "test.og_pts3d";
const RENAMED_BREP = "cube vease";
const RENAMED_POLYGONAL_SURFACE = "surface vease";

test.use({ suiteId: import.meta.url });

test.describe.configure({ mode: "serial" });

test("load objects", async ({ window }) => {
  await loadVeaseTestDatas(window, [BREP_FILE]);
  await loadVeaseTestDatas(window, [POLYGONAL_SURFACE_FILE]);
});

test("navigate to data manager", async ({ window }) => {
  await navigateToDataManagerPage(window);
});

test("import data from data manager", async ({ window }) => {
  await loadVeaseTestDatas(window, [POINTSET_FILE]);
});

test("rename object by clicking item name", async ({ window }) => {
  await openRenameByName(window, brepGeodeObjectType);
});

test("rename object", async ({ window }) => {
  await confirmRename(window, RENAMED_BREP);
});

test("toggle visibility off", async ({ window }) => {
  await toggleRowVisibility(window, pointSetGeodeObjectType);
  await moveMouseOutOfTheWay(window);
  await closeFeedbackSnackbar(window);
});

test("open picture in picture and expand objects", async ({ window }) => {
  await openDataManagerPiP(window);
  await expandMainObjectTree(window);
});

test("focus object from pip", async ({ window }) => {
  await focusRowItem(window, RENAMED_BREP);
});

test("rename dialog via button", async ({ window }) => {
  await openRenameByButton(window, polygonalSurfaceGeodeObjectType);
});

test("rename object via button", async ({ window }) => {
  await confirmRename(window, RENAMED_POLYGONAL_SURFACE);
  await moveMouseOutOfTheWay(window);
});

test("isolate object", async ({ window }) => {
  await isolateRowItem(window, pointSetGeodeObjectType);
  await waitForActionSettled(window);
  await moveMouseOutOfTheWay(window);
  await closeFeedbackSnackbar(window);
});

test("expand pip", async ({ window }) => {
  await expandDataManagerPiP(window);
});

test("delete object", async ({ window }) => {
  await clickdeleteDataButton(window, RENAMED_POLYGONAL_SURFACE);
});

test("confirm delete object", async ({ window }) => {
  await confirmDelete(window);
});

test("delete all data", async ({ window }) => {
  await window.locator("thead .v-selection-control input").first().click({ force: true });
  await window.getByTestId("deleteAllSelectedButton").click();
  await confirmDelete(window);
});
