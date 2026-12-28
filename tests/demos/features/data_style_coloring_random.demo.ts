import { MODEL, RESULT_MS, openSettings, prepareModel } from "@vease_demos/scene";
import {
  closeModelComponentsTree,
  openModelComponentContextMenu,
  openModelComponentsTree,
} from "#ogw_e2e/object_trees/model_components_object_tree.js";
import type { Page } from "@playwright/test";
import { chooseStyle } from "@vease_demos/coloring";
import { closeAllMenus } from "#ogw_e2e/app_interaction.js";
import { demo } from "@vease_demos/demo";
import { setModelColoringStyle } from "#ogw_e2e/data/model/color.js";

const BLOCK = { x: 1000, y: 760 };

// Its blocks start with the same color
async function preparePlainModel(window: Page): Promise<void> {
  await prepareModel(window);
  await openModelComponentsTree(window, MODEL.type, MODEL.name);
  await openModelComponentContextMenu(window, "Blocks");
  await setModelColoringStyle(window, "Constant");
  await closeAllMenus(window);
  await closeModelComponentsTree(window, MODEL.type, MODEL.name);
}

demo("dataStyle.coloring.random", {
  prepare: preparePlainModel,
  play: async (tools) => {
    const settings = await openSettings(tools, BLOCK, "modelStyleMenu");
    await tools.hand.click(settings.getByTestId("modelTab_type"));
    await tools.camera.settle();
    await chooseStyle(tools, settings, "Random");
    await tools.camera.hold(RESULT_MS);
  },
});
