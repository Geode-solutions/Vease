// oxlint-disable max-lines
// Node imports

// Third party imports
import { type Page, expect } from "@playwright/test";

// Local imports
import {
  activateZoomToBox,
  addThreshold,
  clearRuler,
  closeCameraManager,
  drawZoomBox,
  ensureHighlightMenuOpen,
  removeExplodeFilter,
  removeThresholdFilter,
  resetCamera,
  resetExplodeFilter,
  resetShrinkFilter,
  resetThresholdFilter,
  restoreCameraPosition,
  rotateCamera,
  saveCameraPosition,
  selectCameraOrientation,
  selectShrinkDatasets,
  selectThresholdBlockPolyhedron,
  selectThresholdCardAttribute,
  selectThresholdCellAttribute,
  setExplodeFactor,
  setRulerPointInput,
  setShrinkFactor,
  setThresholdMinimum,
  setZScaling,
  toggleCameraManager,
  toggleCameraOrientation,
  toggleCenterOnClick,
  toggleExplodeFilter,
  toggleGridScale,
  toggleRuler,
  toggleRulerSnap,
  toggleShrinkFilter,
  toggleShrinkTargetAllVisible,
  toggleThresholdFilter,
} from "#ogw_e2e/camera_interaction.js";
import {
  addClippingPlane,
  addSlice,
  invertPlaneNormal,
  selectClippingDatasets,
  setPlaneNormal,
  setPlaneOpacity,
  setPlaneOrigin,
  setSliceAxis,
  setSliceIndex,
  toggleClippingPlanes,
  toggleSlice,
  toggleTargetAllVisible,
} from "#ogw_e2e/clipping_planes_interaction.js";
import { brepGeodeObjectType, defaultDataName, rgd3dGeodeObjectType } from "#ogw_e2e/constants.js";
import {
  closeAllMenus,
  closeFeedbackSnackbar,
  moveMouseOutOfTheWay,
} from "#ogw_e2e/app_interaction.js";
import {
  dragContextMenu,
  findOverlappingObjectsPicker,
  getHybridViewerCanvas,
  getHybridViewerCanvasBoundingBox,
  hoverViewer,
  sceneContextMenu,
  stabilizeHoverTooltip,
  viewerContextMenu,
} from "#ogw_e2e/viewer_interaction.js";
import {
  expandGeodeObjectType,
  expandMainObjectTree,
  focusObjectInTree,
  getMainObjectTree,
  showObjectInTree,
} from "#ogw_e2e/object_trees/main_object_tree.js";
import { waitForActionSettled } from "#ogw_e2e/wait_for_action_settled.js";

import { confirmDelete } from "@vease_tests/utils/data_manager";
import { hideObjectInTree } from "#ogw_e2e/object_trees/common.js";
import { loadVeaseTestDatas } from "@vease_tests/utils/load";
import { navigateToDataManagerPage } from "@vease_tests/utils/navigate";
import { setColor } from "#ogw_e2e/data/helpers/color.js";
import { setColorInputText } from "#ogw_e2e/data/helpers/color_picker.js";
import { setMeshEdgesVisibility } from "#ogw_e2e/data/index.js";
// oxlint-disable-next-line import/max-dependencies -- all test helpers and fixtures are required.
import { test } from "@vease_tests/utils/fixtures";

// Constants
const brepFilename = "test.og_brep";
const rgd3dFilename = "grid.og_rgd3d";
const cellAttributeName = "test_cell";
const polyhedronAttributeName = "test_polyhedron";
const vertexAttributeName = "test_vertex";
const ZSCALE_VALUE = 6.6;
const TARGET_TOP = 100;
const CUSTOM_NORMAL_VALUE = -0.2;
const CUSTOM_NORMAL_VALUE_X = -0.15;
const CUSTOM_NORMAL_VALUE_Y = -0.9;
const CUSTOM_NORMAL_VALUE_Z = 0.41;
const CUSTOM_SHRINK_FACTOR = 0.5;
const CUSTOM_EXPLODE_FACTOR = 0.5;
const CUSTOM_PLANE_OPACITY = 0.6;
// The BRep is the unit cube: a custom origin inside it, away from its center
const BREP_CENTER = 0.5;
const CUSTOM_ORIGIN_X = 0.25;
const CUSTOM_ORIGIN_Z = 0.75;
const CUSTOM_SLICE_INDEX = 5;
const THRESHOLD_MINIMUM = 0;
const RULER_POINT_2_X = 1.8;
const RULER_POINT_2_Y = 16.8;
const RULER_POINT_2_Z = 44.9;
const RULER_SNAP_X_RATIO = 0.5;
const SCENE_BACKGROUND_COLOR = "255, 0, 0";
const SCENE_TEXT_COLOR = "255, 255, 255";
// Vease scene defaults (VIEWER_SCENE_COLORS in app/utils/brand_themes.ts)
const SCENE_DEFAULT_BACKGROUND_COLOR = "160, 180, 187";
const SCENE_DEFAULT_TEXT_COLOR = "31, 46, 51";
const RULER_SNAP_POINT_1_Y_RATIO = 0.35;
const RULER_SNAP_POINT_2_Y_RATIO = 0.65;
const ROTATE_DRAG_EDGE_MARGIN = 2;
const ROTATE_DRAG_Y_RATIO = 0.85;
const ZOOM_BOX_DELTA_X = -150;
const ZOOM_BOX_DELTA_Y = -100;

test.use({ suiteId: import.meta.url });

test.describe.configure({ mode: "serial" });

test("load", async ({ window }) => {
  await loadVeaseTestDatas(window, [brepFilename]);
  await loadVeaseTestDatas(window, [rgd3dFilename]);
  await expandMainObjectTree(window);
});

test("reset camera", async ({ window }) => {
  await resetCamera(window);
});

test("grid edges visibility", async ({ window }) => {
  const x = 549;
  const y = 360;
  await viewerContextMenu(window, x, y);
  await setMeshEdgesVisibility(window, true);
  await moveMouseOutOfTheWay(window);
});

test("ruler tool pick point 1 and manual point 2", async ({ window }) => {
  await window.keyboard.press("Escape");
  await toggleRuler(window);
  const hybridViewerCanvas = getHybridViewerCanvas(window);
  const box = await getHybridViewerCanvasBoundingBox(hybridViewerCanvas);
  await hybridViewerCanvas.click({
    position: { x: box.width / 2, y: box.height / 2 },
  });
  await waitForActionSettled(window);
  await setRulerPointInput(window, 2, [RULER_POINT_2_X, RULER_POINT_2_Y, RULER_POINT_2_Z]);
  await moveMouseOutOfTheWay(window);
});

test("ruler tool pick vertex snap points", async ({ window }) => {
  await clearRuler(window);
  await toggleRuler(window);
  await toggleRulerSnap(window);
  const hybridViewerCanvas = getHybridViewerCanvas(window);
  const box = await getHybridViewerCanvasBoundingBox(hybridViewerCanvas);
  await hybridViewerCanvas.click({
    position: {
      x: box.width * RULER_SNAP_X_RATIO,
      y: box.height * RULER_SNAP_POINT_1_Y_RATIO,
    },
  });
  await waitForActionSettled(window);
  await hybridViewerCanvas.click({
    position: {
      x: box.width * RULER_SNAP_X_RATIO,
      y: box.height * RULER_SNAP_POINT_2_Y_RATIO,
    },
  });
  await moveMouseOutOfTheWay(window);
});

test("rotate camera 180 degrees", async ({ window }) => {
  const hybridViewerCanvas = getHybridViewerCanvas(window);
  const box = await getHybridViewerCanvasBoundingBox(hybridViewerCanvas);
  /* Keep the whole drag inside the window: off-screen mouse events are
   * delivered differently on each OS, which changes the final angle.
   * Start below the ruler panel and release just left of the canvas so the
   * pointerup doesn't register as a ruler click. */
  await rotateCamera(window, -box.width, 0, {
    x: box.x + box.width - ROTATE_DRAG_EDGE_MARGIN,
    y: box.y + box.height * ROTATE_DRAG_Y_RATIO,
  });
  await moveMouseOutOfTheWay(window);
});

test("overlapping objects context menu", async ({ window }) => {
  await toggleRuler(window);
  await clearRuler(window);
  await resetCamera(window);
  await findOverlappingObjectsPicker(window);
});

test("select regulargrid3d and change color", async ({ window }) => {
  await window
    .locator(".intermediate-picker-item")
    .filter({ hasText: rgd3dGeodeObjectType })
    .first()
    .click();
  await waitForActionSettled(window);
  await setColor(window, "meshCellsMenu");
});

test("overlapping objects context menu at top", async ({ window }) => {
  await dragContextMenu(window, { targetY: TARGET_TOP });
});

test("visibility off grid and expand brep focus", async ({ window }) => {
  await closeAllMenus(window);
  await expandGeodeObjectType(window, rgd3dGeodeObjectType);
  await hideObjectInTree(window, rgd3dGeodeObjectType, "grid", getMainObjectTree(window));
  await focusObjectInTree(window, brepGeodeObjectType, defaultDataName);
  await moveMouseOutOfTheWay(window);
});

test("center on click", async ({ window }) => {
  await toggleCenterOnClick(window);
  const hybridViewerCanvas = getHybridViewerCanvas(window);
  await hybridViewerCanvas.click({
    position: { x: 750, y: 250 },
  });
});

test("toggle grid scale tool", async ({ window }) => {
  await toggleGridScale(window);
});

test("z scaling value 6.6", async ({ window }) => {
  await setZScaling(window, ZSCALE_VALUE);
  await resetCamera(window);
});

test("save camera position", async ({ window }) => {
  await toggleCameraManager(window);
  await saveCameraPosition(window, "angle 1");
});

test("only one tool panel open at a time", async ({ window }) => {
  await closeCameraManager(window);
  await toggleCameraManager(window);
  const closeCameraManagerButton = window.getByTestId("closeCameraManagerButton");
  const screenshotButton = window.getByTestId("screenshotButton");
  const screenshotActionButton = window.getByTestId("screenshotActionButton");

  await expect(closeCameraManagerButton).toBeVisible();

  await screenshotButton.click();
  await waitForActionSettled(window);

  await expect(closeCameraManagerButton).not.toBeVisible();
  await expect(screenshotActionButton).toBeVisible();

  await moveMouseOutOfTheWay(window);
});

test("camera orientation", async ({ window }) => {
  const screenshotButton = window.getByTestId("screenshotButton");
  await screenshotButton.click();
  await waitForActionSettled(window);
  const screenshotActionButton = window.getByTestId("screenshotActionButton");

  await expect(screenshotActionButton).not.toBeVisible();

  await toggleCameraOrientation(window);
  await selectCameraOrientation(window, "X+");
});

test("z scaling value 1", async ({ window }) => {
  await setZScaling(window, 1);
  await resetCamera(window);
});

test("cells hover highlight", async ({ window }) => {
  await showObjectInTree(window, "BRep");
  await hideObjectInTree(window, "RegularGrid3D", undefined, getMainObjectTree(window));
  await resetCamera(window);
  await ensureHighlightMenuOpen(window, "highlightOnHoverCellsButton");
  await window.getByTestId("highlightOnHoverCellsButton").click();
  await waitForActionSettled(window);
  await hoverViewer(window);
  await stabilizeHoverTooltip(window);
});

test("points hover highlight", async ({ window }) => {
  await ensureHighlightMenuOpen(window, "highlightOnHoverPointsButton");
  await window.getByTestId("highlightOnHoverPointsButton").click();
  await waitForActionSettled(window);
  await hoverViewer(window);
  await stabilizeHoverTooltip(window);
});

test("highlight cells on grid", async ({ window }) => {
  await window.getByTestId("hoverHighlightChip").click();
  await waitForActionSettled(window);
  await showObjectInTree(window, "RegularGrid3D");
  await hideObjectInTree(window, "BRep", undefined, getMainObjectTree(window));
  await resetCamera(window);
  await ensureHighlightMenuOpen(window, "highlightOnHoverCellsButton");
  await window.getByTestId("highlightOnHoverCellsButton").click();
  await waitForActionSettled(window);
  await hoverViewer(window);
  await stabilizeHoverTooltip(window);
});

test("highlight points on grid", async ({ window }) => {
  await window.getByTestId("highlightOnHoverButton").click();
  await waitForActionSettled(window);
  await ensureHighlightMenuOpen(window, "highlightOnHoverPointsButton");
  await window.getByTestId("highlightOnHoverPointsButton").click();
  await waitForActionSettled(window);
  await hoverViewer(window);
  await stabilizeHoverTooltip(window);
});

test("restore camera position", async ({ window }) => {
  await window.keyboard.press("Escape");
  await toggleCameraManager(window);
  await restoreCameraPosition(window, "angle 1");
});

test("screenshot file without background", async ({ window }) => {
  await closeCameraManager(window);
  // Close any open menus from previous test
  await closeAllMenus(window);
  await closeAllMenus(window);
  await window.getByTestId("screenshotButton").click();
  await window.getByTestId("screenshotFileNameInput").locator("input").fill("screenshot 1");
  await window.getByTestId("screenshotIncludeBackgroundSwitch").getByRole("checkbox").uncheck();
  await window.getByTestId("screenshotActionButton").click();
  await waitForActionSettled(window);
  await closeFeedbackSnackbar(window);
});

test("screenshot clipboard with background", async ({ window }) => {
  await window.getByTestId("screenshotButton").click();
  await window.getByTestId("screenshotClipboardButton").click();
  await window.getByTestId("screenshotIncludeBackgroundSwitch").getByRole("checkbox").check();
  await window.getByTestId("screenshotActionButton").click();
  await waitForActionSettled(window);
  await closeFeedbackSnackbar(window);
});

test("screenshot custom pixel size", async ({ window }) => {
  const RATIO_TOLERANCE_PX = 2;
  const SIZE_FACTOR = 2;
  await window.getByTestId("screenshotButton").click();
  await window.getByTestId("screenshotFileButton").click();
  const widthInput = window.getByTestId("screenshotWidthInput").locator("input");
  const heightInput = window.getByTestId("screenshotHeightInput").locator("input");
  await window.getByTestId("screenshotFileNameInput").locator("input").fill("screenshot size");

  await expect(widthInput).not.toHaveValue("");

  const width = Number(await widthInput.inputValue());
  const height = Number(await heightInput.inputValue());

  expect(width).toBeGreaterThan(0);
  expect(height).toBeGreaterThan(0);

  const newWidth = width * SIZE_FACTOR;
  await widthInput.fill(String(newWidth));
  await widthInput.blur();
  // Height follows the width to keep the viewer aspect ratio
  const expectedHeight = Math.round((newWidth * height) / width);

  await expect
    .poll(async () => Math.abs(Number(await heightInput.inputValue()) - expectedHeight))
    .toBeLessThanOrEqual(RATIO_TOLERANCE_PX);
  await expect(widthInput).toHaveValue(String(newWidth));

  // With Include UI, the size is the tab size and cannot be edited
  const includeUi = window.getByTestId("screenshotIncludeUiSwitch").getByRole("checkbox");
  await includeUi.check();

  await expect(widthInput).toHaveAttribute("readonly");
  await expect(heightInput).toHaveAttribute("readonly");

  await includeUi.uncheck();

  await expect(widthInput).not.toHaveAttribute("readonly");
  await expect(widthInput).toHaveValue(String(newWidth));

  await window.getByTestId("screenshotActionButton").click();
  await waitForActionSettled(window);

  // The download event is not reliable in the Electron window: check the success feedback instead
  await expect(
    window.getByTestId("feedbackSnackbar").getByText("Screenshot downloaded"),
  ).toBeVisible();

  await closeFeedbackSnackbar(window);
});

async function openSceneMenuItem(window: Page, menuTestId: string): Promise<void> {
  await sceneContextMenu(window);
  await window.getByTestId(menuTestId).click();
  await waitForActionSettled(window);
}

async function setSceneTextStyle(window: Page, color: string, font: string): Promise<void> {
  await openSceneMenuItem(window, "sceneTextMenu");
  await setColorInputText(window, color);
  await window.getByTestId("sceneFontFamilySelect").click();
  await window.getByRole("option", { name: font }).click();
  await waitForActionSettled(window);
  await closeAllMenus(window);
}

test("open scene background menu", async ({ window }) => {
  await openSceneMenuItem(window, "sceneBackgroundMenu");
});

test("scene background color", async ({ window }) => {
  await setColorInputText(window, SCENE_BACKGROUND_COLOR);
  await closeAllMenus(window);
});

test("scene text color and font", async ({ window }) => {
  await setSceneTextStyle(window, SCENE_TEXT_COLOR, "Times");
});

test("scene compass", async ({ window }) => {
  await openSceneMenuItem(window, "sceneOrientationWidgetMenu");
  await window.getByTestId("sceneOrientationWidgetCompass").click();
  await waitForActionSettled(window);
  await closeAllMenus(window);
});

test("camera orientation with the compass", async ({ window }) => {
  // The panel reads N, E, S, W, Up and Down on a dial turned with the camera, like the scene compass
  await toggleCameraOrientation(window);
  await window.getByTestId("cameraOrientationYPlusButton").hover();
  await waitForActionSettled(window);
});

test("scene defaults restored", async ({ window }) => {
  // The orientation panel holds a canvas (its cube) in the viewer: closed before the scene menu
  await toggleCameraOrientation(window);
  await openSceneMenuItem(window, "sceneOrientationWidgetMenu");
  await window.getByTestId("sceneOrientationWidgetAxes").click();
  await waitForActionSettled(window);
  await closeAllMenus(window);
  await setSceneTextStyle(window, SCENE_DEFAULT_TEXT_COLOR, "Arial");
  await openSceneMenuItem(window, "sceneBackgroundMenu");
  await setColorInputText(window, SCENE_DEFAULT_BACKGROUND_COLOR);
  await closeAllMenus(window);
});

test("screenshot file with UI", async ({ window }) => {
  await window.getByTestId("screenshotButton").click();
  await window.getByTestId("screenshotFileButton").click();
  await window.getByTestId("screenshotFileNameInput").locator("input").fill("screenshot ui");
  await window.getByTestId("screenshotIncludeUiSwitch").getByRole("checkbox").check();
  await window.getByTestId("screenshotActionButton").click();
  await waitForActionSettled(window);

  await expect(window.getByTestId("feedbackSnackbar")).toContainText("Screenshot downloaded");

  await closeFeedbackSnackbar(window);
});

test("open shrink filter tool", async ({ window }) => {
  await toggleGridScale(window);
  await resetCamera(window);
  await showObjectInTree(window, "BRep");
  await toggleShrinkFilter(window);
});

test("open clipping planes tool", async ({ window }) => {
  await toggleShrinkFilter(window);
  await toggleClippingPlanes(window);
});

test("clipping planes invert normal", async ({ window }) => {
  await invertPlaneNormal(window, 0);
});

test("clipping planes custom origin and normal values", async ({ window }) => {
  await setPlaneNormal(window, 0, [CUSTOM_NORMAL_VALUE, 1, CUSTOM_NORMAL_VALUE]);
});

test("clipping planes target specific brep dataset", async ({ window }) => {
  await toggleTargetAllVisible(window);
  await selectClippingDatasets(window, "test");
  await hideObjectInTree(window, "RegularGrid3D", undefined, getMainObjectTree(window));
  await resetCamera(window);
});

async function expectFirstPlaneOrigin(window: Page, [x, y, z]: readonly number[]): Promise<void> {
  const inputs = window
    .getByTestId("planeCard")
    .first()
    .getByTestId("planeOriginInput")
    .locator("input");

  await expect(inputs.nth(0)).toHaveValue(String(x));
  await expect(inputs.nth(1)).toHaveValue(String(y));
  await expect(inputs.nth(2)).toHaveValue(String(z));
}

test("clipping planes custom origin kept when changing the targets", async ({ window }) => {
  const brepCenter = [BREP_CENTER, BREP_CENTER, BREP_CENTER];
  const customOrigin = [CUSTOM_ORIGIN_X, BREP_CENTER, CUSTOM_ORIGIN_Z];

  await expectFirstPlaneOrigin(window, brepCenter);

  await setPlaneOrigin(window, 0, customOrigin);
  await toggleTargetAllVisible(window);

  await expectFirstPlaneOrigin(window, customOrigin);

  await toggleTargetAllVisible(window);

  await expectFirstPlaneOrigin(window, customOrigin);

  // Back to the BRep center: the next tests start from the same plane
  await setPlaneOrigin(window, 0, brepCenter);
  await moveMouseOutOfTheWay(window);
});

test("shrink filter factor 50 percent", async ({ window }) => {
  await toggleClippingPlanes(window);
  await toggleShrinkFilter(window);
  await toggleShrinkTargetAllVisible(window);
  await selectShrinkDatasets(window, "test");
  await setShrinkFactor(window, CUSTOM_SHRINK_FACTOR);
});

test("clipping planes hover highlight on cell", async ({ window }) => {
  await toggleShrinkFilter(window);
  await toggleCameraOrientation(window);
  await selectCameraOrientation(window, "Y+");
  await ensureHighlightMenuOpen(window, "highlightOnHoverCellsButton");
  await window.getByTestId("highlightOnHoverCellsButton").click();
  await waitForActionSettled(window);
  await hoverViewer(window, { x: 604, y: 490 });
  await stabilizeHoverTooltip(window);
});

test("clipping planes add second plane", async ({ window }) => {
  await window.keyboard.press("Escape");
  await toggleClippingPlanes(window);
  await addClippingPlane(window);
});

test("shrink filter reset", async ({ window }) => {
  await toggleClippingPlanes(window);
  await toggleShrinkFilter(window);
  await resetShrinkFilter(window);
});

test("clipping planes multiple planes and datas", async ({ window }) => {
  await toggleShrinkFilter(window);
  await toggleCameraOrientation(window);
  await selectCameraOrientation(window, "X-");
  await showObjectInTree(window, "RegularGrid3D");
  await resetCamera(window);
  await toggleClippingPlanes(window);
  await selectClippingDatasets(window, "grid");
  await setPlaneNormal(window, 0, [1, 0, 0]);
  await setPlaneNormal(window, 1, [
    CUSTOM_NORMAL_VALUE_X,
    CUSTOM_NORMAL_VALUE_Y,
    CUSTOM_NORMAL_VALUE_Z,
  ]);
  await resetCamera(window);
});

test("clipping planes opacity", async ({ window }) => {
  await setPlaneOpacity(window, 0, CUSTOM_PLANE_OPACITY);
  await setPlaneOpacity(window, 1, 1);
});

test("threshold filter mesh cell attribute", async ({ window }) => {
  await closeAllMenus(window);
  await toggleThresholdFilter(window);
  await selectThresholdCellAttribute(window, "grid", cellAttributeName);
  await setThresholdMinimum(window, THRESHOLD_MINIMUM);
  await moveMouseOutOfTheWay(window);
});

test("threshold filter reset", async ({ window }) => {
  await resetThresholdFilter(window);
  await moveMouseOutOfTheWay(window);
});

test("threshold filter model block polyhedron attribute", async ({ window }) => {
  await selectThresholdBlockPolyhedron(window, defaultDataName, polyhedronAttributeName);
  await setThresholdMinimum(window, THRESHOLD_MINIMUM);
  await moveMouseOutOfTheWay(window);
});

test("threshold filter model block multiple attributes", async ({ window }) => {
  await addThreshold(window);
  await selectThresholdCardAttribute(window, "Block vertex attribute", vertexAttributeName, 1);
  await setThresholdMinimum(window, THRESHOLD_MINIMUM, 1);
  await moveMouseOutOfTheWay(window);
});

test("threshold filter remove", async ({ window }) => {
  await removeThresholdFilter(window);
  await closeAllMenus(window);
  await moveMouseOutOfTheWay(window);
});

test("exploded view open on brep", async ({ window }) => {
  await hideObjectInTree(window, "RegularGrid3D", undefined, getMainObjectTree(window));
  await toggleExplodeFilter(window);
  await resetCamera(window);
});

test("exploded view factor change", async ({ window }) => {
  await setExplodeFactor(window, CUSTOM_EXPLODE_FACTOR);
  await resetCamera(window);
});

test("exploded view remove", async ({ window }) => {
  await resetExplodeFilter(window);
  await resetCamera(window);
  await removeExplodeFilter(window);
  await toggleExplodeFilter(window);
  await showObjectInTree(window, "RegularGrid3D");
  await resetCamera(window);
});

test("clipping planes slice hidden for mixed datasets", async ({ window }) => {
  await toggleClippingPlanes(window);

  await expect(window.getByTestId("sliceSwitch")).toHaveCount(0);
});

test("clipping planes slice on grid", async ({ window }) => {
  await selectClippingDatasets(window, "test");
  await toggleSlice(window);
});

test("clipping planes slice index", async ({ window }) => {
  await setSliceIndex(window, CUSTOM_SLICE_INDEX);
});

test("clipping planes slice YZ axis", async ({ window }) => {
  await setSliceAxis(window, "YZ");
});

test("clipping planes add second slice", async ({ window }) => {
  await addSlice(window);
  await setSliceAxis(window, "XY", 1);
  await setSliceIndex(window, CUSTOM_SLICE_INDEX, 1);
});

test("zoom to box", async ({ window }) => {
  await toggleClippingPlanes(window);
  await activateZoomToBox(window);
  await drawZoomBox(window, ZOOM_BOX_DELTA_X, ZOOM_BOX_DELTA_Y);
});

test("delete all data", async ({ window }) => {
  await navigateToDataManagerPage(window);
  await window.locator("thead .v-selection-control input").first().click({ force: true });
  await window.getByTestId("deleteAllSelectedButton").click();
  await confirmDelete(window);
});
