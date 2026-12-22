// Node imports

// Third party imports
import { expect } from "@playwright/test";

// Local imports
import { NEWER_PROJECT_VERSION, writeNewerProject } from "@vease_tests/utils/project_files";
import {
  beforeAllTimeout,
  brepGeodeObjectType,
  polygonalSurfaceGeodeObjectType,
} from "#ogw_e2e/constants.js";
import {
  closeAllMenus,
  closeFeedbackSnackbar,
  moveMouseOutOfTheWay,
} from "#ogw_e2e/app_interaction.js";
import { confirmAssign, selectCrs } from "#ogw_e2e/crs.js";
import { expandMainObjectTree, getMainObjectTree } from "#ogw_e2e/object_trees/main_object_tree.js";
import {
  exportProject,
  importProject,
  selectProjectFile,
} from "@vease_tests/utils/project_interaction";
import { navigateToDataManagerPage, navigateToViewerPage } from "@vease_tests/utils/navigate";
import { openMeshMenu, toggleModelCorners } from "@vease_tests/utils/object_tree";
import {
  resetCamera,
  selectCameraOrientation,
  setZScaling,
  toggleCameraOrientation,
} from "#ogw_e2e/camera_interaction.js";
import {
  setMeshEdgesColor,
  setMeshEdgesWidth,
  setMeshPolygonsVertexAttribute,
} from "#ogw_e2e/data/index.js";
import { expectZScaling } from "@vease_tests/utils/scene_tools";
import { loadVeaseTestDatas } from "@vease_tests/utils/load";
import { openCrsByButton } from "@vease_tests/utils/crs";
import { test } from "@vease_tests/utils/fixtures";

// Constants
const meshFilename = "test.og_psf3d";
const brepFilename = "test.og_brep";
const vertexAttributeName = "test_vertex";
const modifiedVertexAttributeName = "test_vertex2";
const colorMapName = "vikO";
const LAMBERT_93 = "RGF93 v1 / Lambert-93";
const edgesWidth = 5;
const modifiedEdgesWidth = 2;
const zScaleValue = 3;

test.use({ suiteId: import.meta.url });

test.describe.configure({ mode: "serial" });

// Exported project files are shared between the serial tests below
let exportedProjectPath = "";
let modifiedProjectPath = "";

test("load mesh and model", async ({ window }) => {
  await loadVeaseTestDatas(window, [meshFilename]);
  await loadVeaseTestDatas(window, [brepFilename]);
  await expandMainObjectTree(window);
});

// A newer project is refused before anything is asked or changed
test("refuses a project saved by a newer version", async ({ window }, testInfo) => {
  const newerProjectPath = testInfo.outputPath("newer_project.vease");
  await writeNewerProject(newerProjectPath);
  await selectProjectFile(window, newerProjectPath);

  await expect(window.getByTestId("feedbackSnackbar")).toContainText(
    `project format ${NEWER_PROJECT_VERSION}`,
  );
  await expect(window.getByTestId("saveBeforeOpenDiscard")).toBeHidden();
  await expect(getMainObjectTree(window)).toContainText(polygonalSurfaceGeodeObjectType);

  await closeFeedbackSnackbar(window);
  await closeAllMenus(window);
});

test("mesh vertex attribute", async ({ window }) => {
  await openMeshMenu(window);
  await setMeshPolygonsVertexAttribute(window, vertexAttributeName, { colorMap: colorMapName });
});

test("mesh edges color", async ({ window }) => {
  await openMeshMenu(window);
  await setMeshEdgesColor(window);
});

test("mesh edges width", async ({ window }) => {
  await openMeshMenu(window);
  await setMeshEdgesWidth(window, edgesWidth);
});

test("model corners visibility off", async ({ window }) => {
  await toggleModelCorners(window);
});

// The project crs is saved with the project
test("assign a crs to the model", async ({ window }) => {
  await navigateToDataManagerPage(window);
  await openCrsByButton(window, brepGeodeObjectType);
  await selectCrs(window, LAMBERT_93);
  await confirmAssign(window);
  await navigateToViewerPage(window);
  await moveMouseOutOfTheWay(window);

  await expect(window.getByTestId("projectCrs")).toContainText("EPSG:2154");
});

// The z scaling and the camera are saved with the project
test("z scaling and camera orientation", async ({ window }) => {
  await setZScaling(window, zScaleValue);
  await resetCamera(window);
  await toggleCameraOrientation(window);
  await selectCameraOrientation(window, "X+");
  await closeAllMenus(window);
  await moveMouseOutOfTheWay(window);
});

test("export project", async ({ window, electronApp }, testInfo) => {
  exportedProjectPath = testInfo.outputPath("project.vease");
  await exportProject(window, exportedProjectPath, electronApp);
});

// Each import runs in a freshly relaunched app, so what is displayed afterwards comes from the project file
test("import exported project", async ({ restartApp }) => {
  test.setTimeout(beforeAllTimeout);

  const window = await restartApp();
  await importProject(window, exportedProjectPath);
  await moveMouseOutOfTheWay(window);

  await expect(window.getByTestId("projectCrs")).toContainText("EPSG:2154");
  await expectZScaling(window, zScaleValue);
  await moveMouseOutOfTheWay(window);
});

// The app was restarted by the previous test: the window fixture still points to the closed page
test("modify imported project", async ({ app }) => {
  const { window } = app;
  await openMeshMenu(window);
  await setMeshPolygonsVertexAttribute(window, modifiedVertexAttributeName);
  await openMeshMenu(window);
  await setMeshEdgesWidth(window, modifiedEdgesWidth);
  await toggleModelCorners(window);
});

test("export modified project", async ({ app, electronApp }, testInfo) => {
  const { window } = app;
  modifiedProjectPath = testInfo.outputPath("modified_project.vease");
  await exportProject(window, modifiedProjectPath, electronApp);
});

test("import modified project", async ({ restartApp }) => {
  test.setTimeout(beforeAllTimeout);

  const window = await restartApp();
  await importProject(window, modifiedProjectPath);
  await expectZScaling(window, zScaleValue);
  await moveMouseOutOfTheWay(window);
});
