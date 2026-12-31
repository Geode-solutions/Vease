import { RESULT_MS, clickToolbar, prepareModel } from "@vease_demos/scene";
import {
  closeCreateToolsPanel,
  fillPointCoords,
  openCreateToolsPanel,
  selectCreateTool,
  submitCreateObject,
} from "@vease_tests/utils/create_objects";
import type { Page } from "@playwright/test";
import { demo } from "@vease_demos/demo";
import { expandMainObjectTree } from "#ogw_e2e/object_trees/main_object_tree.js";

// The ids follow the order of creation: another one than the order of the names. The objects of the test files cannot
// Show it, the copies of a file have the same id
// On the model, in meters
const WELL = { x: 1_755_000, y: 5_880_000 };
const SPACING = 4000;
const NAMES = ["Well D", "Well B", "Well E", "Well A", "Well C"];

async function createPointSet(window: Page, name: string, index: number): Promise<void> {
  await openCreateToolsPanel(window);
  await selectCreateTool(window, "Point");
  await window.getByLabel("Point Set Name").fill(name);
  await fillPointCoords(window, 0, { x: WELL.x + index * SPACING, y: WELL.y, z: 0 });
  await submitCreateObject(window);
  await closeCreateToolsPanel(window);
}

demo("objectTree.sort", {
  prepare: async (window) => {
    await prepareModel(window);
    for (const [index, name] of NAMES.entries()) {
      // oxlint-disable-next-line no-await-in-loop
      await createPointSet(window, name, index);
    }
    await expandMainObjectTree(window);
  },
  play: async (tools) => {
    const { camera, hand } = tools;
    const button = await clickToolbar(tools, "sortObjectsButton");
    await camera.settle();
    await camera.hold(RESULT_MS);
    await hand.click(button);
    await camera.settle();
    await camera.hold(RESULT_MS);
  },
});
