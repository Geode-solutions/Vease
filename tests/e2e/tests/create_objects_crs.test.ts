// Node imports

// Third party imports

// Local imports
import { BREP_FILE, BREP_NAME, LAMBERT_93 } from "#ogw_e2e/crs_test_data.js";
import { brepGeodeObjectType, pointSetGeodeObjectType } from "#ogw_e2e/constants.js";
import {
  confirmAssign,
  expectCrsMismatch,
  expectTreeCrs,
  openCrsFromTree,
  selectCrs,
} from "#ogw_e2e/crs.js";
import {
  fillPointsCoords,
  openCreateToolsPanel,
  selectCreateTool,
  submitCreateObject,
} from "@vease_tests/utils/create_objects";
import { loadVeaseTestDatas } from "@vease_tests/utils/load";
import { moveMouseOutOfTheWay } from "#ogw_e2e/app_interaction.js";
import { test } from "@vease_tests/utils/fixtures";

// Constants
const POINT_NAME = "New PointSet";
const POINTS_COORDS = [{ x: 0.5, y: 0.5, z: 0 }];

test.use({ suiteId: import.meta.url });

test.describe.configure({ mode: "serial" });

test("load a model", async ({ window }) => {
  await loadVeaseTestDatas(window, [BREP_FILE]);
});

// The first crs sets the project crs
test("assign a crs to the model", async ({ window }) => {
  test.slow();

  await openCrsFromTree(window, brepGeodeObjectType, BREP_NAME);
  await selectCrs(window, LAMBERT_93);
  await confirmAssign(window);
  await moveMouseOutOfTheWay(window);
});

test("create a point", async ({ window }) => {
  await openCreateToolsPanel(window);
  await selectCreateTool(window, "Point");
  await fillPointsCoords(window, POINTS_COORDS);
  await submitCreateObject(window);
});

test("the created point has the project crs", async ({ window }) => {
  await expectTreeCrs(window, pointSetGeodeObjectType, POINT_NAME, "EPSG:2154");
  await expectCrsMismatch(window, pointSetGeodeObjectType, POINT_NAME, false);
  await moveMouseOutOfTheWay(window);
});
