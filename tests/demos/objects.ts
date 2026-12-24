// Several objects in the same project, for the demos of the objects tree and of the data manager
import type { Locator, Page } from "@playwright/test";

import { READING_MS, RESULT_MS, clickToolbar } from "./scene";
import { expandMainObjectTree, getMainObjectTree } from "#ogw_e2e/object_trees/main_object_tree.js";
import { loadOgwTestDatas, loadVeaseTestDatas } from "@vease_tests/utils/load";
import { resetCamera, rotateCamera } from "#ogw_e2e/camera_interaction.js";
import type { DemoTools } from "./demo";
import { getDataTableRow } from "@vease_tests/utils/data_manager";
import { getTreeRowByTextAndParent } from "#ogw_e2e/object_trees/common.js";

// All of the same scale, to be seen together
const GRID = { file: "grid.og_rgd3d", type: "RegularGrid3D", name: "grid" };
const SURFACE = { file: "test.og_psf3d", type: "PolygonalSurface3D", name: "test" };
const SOLID = { file: "test.og_hso3d", type: "HybridSolid3D", name: "test" };
// Next to the other surface
const MOVED_SURFACE_FILE = "test_translated.og_psf3d";
const VIEW_DRAG = { x: -190, y: -230 };

async function prepareObjects(window: Page): Promise<void> {
  for (const { file } of [GRID, SURFACE, SOLID]) {
    // oxlint-disable-next-line no-await-in-loop
    await loadVeaseTestDatas(window, [file]);
  }
  await loadOgwTestDatas(window, [MOVED_SURFACE_FILE]);
  await resetCamera(window);
  await rotateCamera(window, VIEW_DRAG.x, VIEW_DRAG.y);
  await expandMainObjectTree(window);
}

async function objectRow(
  window: Page,
  { type, name }: { type: string; name: string },
): Promise<Locator> {
  const row = await getTreeRowByTextAndParent(window, type, name, getMainObjectTree(window));
  return row;
}

// Opens the data manager over the 3D view, to see what its table changes
async function openTableOverView(window: Page): Promise<void> {
  await window.getByTestId("dataManagerNavButton").click();
  await window.getByTestId("dataManagerPiPButton").click();
  await window.getByTestId("dataManagerPiPExpandButton").waitFor();
}

// Clicks a button of the line of an object in the data manager, then shows the 3D view
async function clickInTable(tools: DemoTools, type: string, testId: string): Promise<void> {
  const { window, camera, hand } = tools;
  const row = getDataTableRow(window, type);
  await camera.hold(READING_MS);
  await camera.focus(row);
  await hand.click(row.getByTestId(testId));
  await camera.settle();
  await camera.wide();
  await camera.hold(RESULT_MS);
}

// Clicks a button of the side bar, then shows what it opens
async function openFromSideBar(tools: DemoTools, testId: string, opened: Locator): Promise<void> {
  const { camera } = tools;
  await clickToolbar(tools, testId);
  await opened.waitFor();
  await camera.settle();
  await camera.wide();
  await camera.hold(RESULT_MS);
}

export {
  GRID,
  SOLID,
  SURFACE,
  clickInTable,
  objectRow,
  openFromSideBar,
  openTableOverView,
  prepareObjects,
};
