// Several objects in the same project, for the demos of the objects tree and of the data manager
import type { Locator, Page } from "@playwright/test";

import { READING_MS, RESULT_MS, clickToolbar } from "./scene";
import { expandMainObjectTree, getMainObjectTree } from "#ogw_e2e/object_trees/main_object_tree.js";
import { loadDemoData, showVolume } from "./data";
import type { DemoTools } from "./demo";
import { getDataTableRow } from "@vease_tests/utils/data_manager";
import { getTreeRowByTextAndParent } from "#ogw_e2e/object_trees/common.js";

// Parts of the same area, to be seen together
const GRID = { file: "grid.og_rgd3d", type: "RegularGrid3D", name: "grid" };
const SURFACE = { file: "topography.og_tsf3d", type: "TriangulatedSurface3D", name: "topography" };
const SOLID = { file: "waipapa.og_tso3d", type: "TetrahedralSolid3D", name: "waipapa" };
const FAULTS = { file: "faults.og_edc3d", type: "EdgedCurve3D", name: "faults" };

async function prepareObjects(window: Page): Promise<void> {
  for (const { file } of [GRID, SURFACE, SOLID, FAULTS]) {
    // oxlint-disable-next-line no-await-in-loop
    await loadDemoData(window, file);
  }
  await showVolume(window);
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
