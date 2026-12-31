// Node imports

// Third party imports
import { expect } from "@playwright/test";

// Local imports
import { ALIGN_SOURCE, ALIGN_TARGET, LAMBERT_93 } from "#ogw_e2e/crs_test_data.js";
import { applyAlignment, startAlignment } from "#ogw_e2e/crs.js";
import {
  expectNoBasemapInTree,
  setBasemapOpacity,
  toggleBasemap,
  toggleBasemapCrop,
  zoomAndRest,
} from "#ogw_e2e/basemap.js";
import { navigateToDataManagerPage, navigateToViewerPage } from "@vease_tests/utils/navigate";
import {
  removeExplodeFilter,
  resetCamera,
  resetExplodeFilter,
  setExplodeFactor,
  toggleExplodeFilter,
  toggleGridScale,
} from "#ogw_e2e/camera_interaction.js";
import { brepGeodeObjectType } from "#ogw_e2e/constants.js";
import { fillAlignment } from "#ogw_e2e/crs_flows.js";
import { loadVeaseTestDatas } from "@vease_tests/utils/load";
import { moveMouseOutOfTheWay } from "#ogw_e2e/viewer_interaction.js";
import { openCrsByButton } from "@vease_tests/utils/crs";
import { test } from "@vease_tests/utils/fixtures";
import { toggleClippingPlanes } from "#ogw_e2e/clipping_planes_interaction.js";
import { toggleGeologyBasemap } from "@vease_tests/utils/basemap";

// Constants
const BREP_FILE = "test.og_brep";
const EXPLODE_FACTOR = 0.5;
const BASEMAP_OPACITY = 50;
const ZOOM_STEPS = 8;

test.use({ suiteId: import.meta.url });

test.describe.configure({ mode: "serial" });

// The basemap is off in app.config.ts until the terms of use cover it
test.skip(true, "Basemap disabled in app.config.ts");

test("load a model", async ({ window }) => {
  await loadVeaseTestDatas(window, [BREP_FILE]);
});

test("no basemap without crs", async ({ window }) => {
  await expectNoBasemapInTree(window);

  await expect(window.getByTestId("basemapAttribution")).toBeHidden();
});

test("open the crs dialog", async ({ window }) => {
  test.slow();

  await navigateToDataManagerPage(window);
  await openCrsByButton(window, brepGeodeObjectType);
});

// Aligned in the center of France (Lambert-93 700 000 / 6 600 000): the real tiles of EOX and the IGN exist there
test("start aligning the model on a crs", async ({ window }) => {
  await startAlignment(window);
});

test("fill the alignment points in the center of France", async ({ window }) => {
  await fillAlignment(window, ALIGN_SOURCE, ALIGN_TARGET, LAMBERT_93);
});

test("apply the alignment", async ({ window }) => {
  await applyAlignment(window);
  await navigateToViewerPage(window);
  await moveMouseOutOfTheWay(window);
});

// No action: the basemap shows as soon as the project has a CRS
test("the satellite basemap shows on its own", async ({ window }) => {
  await expect(window.getByTestId("basemapAttribution")).toContainText("EOX");

  await moveMouseOutOfTheWay(window);
});

test("zooming in sharpens the visible area of the map", async ({ window }) => {
  await zoomAndRest(window, ZOOM_STEPS);
});

test("back to the whole model", async ({ window }) => {
  await resetCamera(window);
  await moveMouseOutOfTheWay(window);
});

test("crop to data keeps the map on the model top", async ({ window }) => {
  await toggleBasemapCrop(window);
  await moveMouseOutOfTheWay(window);
});

test("crop to data back off", async ({ window }) => {
  await toggleBasemapCrop(window);
  await moveMouseOutOfTheWay(window);
});

test("grid scale measures the data, not the basemap", async ({ window }) => {
  await toggleGridScale(window);
  await moveMouseOutOfTheWay(window);
});

test("grid scale off", async ({ window }) => {
  await toggleGridScale(window);
  await moveMouseOutOfTheWay(window);
});

test("exploded view keeps the basemap on top", async ({ window }) => {
  await toggleExplodeFilter(window);
  await setExplodeFactor(window, EXPLODE_FACTOR);
  await resetCamera(window);
  await moveMouseOutOfTheWay(window);
});

test("basemap goes back down without explosion", async ({ window }) => {
  await resetExplodeFilter(window);
  await removeExplodeFilter(window);
  await toggleExplodeFilter(window);
  await resetCamera(window);
  await moveMouseOutOfTheWay(window);
});

test("clipping planes cut the basemap", async ({ window }) => {
  await toggleClippingPlanes(window);
  await moveMouseOutOfTheWay(window);
});

test("clipping planes off", async ({ window }) => {
  await toggleClippingPlanes(window);
  await moveMouseOutOfTheWay(window);
});

test("show the routes over the satellite map", async ({ window }) => {
  await toggleBasemap(window, "Routes");
});

test("lower the routes opacity", async ({ window }) => {
  await setBasemapOpacity(window, "Routes", BASEMAP_OPACITY);
  await moveMouseOutOfTheWay(window);
});

test("show the geology under the routes", async ({ window }) => {
  await toggleGeologyBasemap(window);
});

test("hide the geology", async ({ window }) => {
  await toggleGeologyBasemap(window);
});

test("crop the routes only", async ({ window }) => {
  await toggleBasemapCrop(window, "Routes");
  await moveMouseOutOfTheWay(window);
});

test("hide the satellite map, the routes stay", async ({ window }) => {
  await toggleBasemap(window, "Satellite");
});

test("hide the basemap", async ({ window }) => {
  await toggleBasemap(window);

  await expect(window.getByTestId("basemapAttribution")).toBeHidden();
});
