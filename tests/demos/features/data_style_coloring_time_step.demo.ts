import { MODEL, RESULT_MS, openSettings, prepareModel, sliderPoint } from "@vease_demos/scene";
import {
  closeModelComponentsTree,
  openModelComponentContextMenu,
  openModelComponentsTree,
} from "#ogw_e2e/object_trees/model_components_object_tree.js";
import type { Page } from "@playwright/test";
import { closeAllMenus } from "#ogw_e2e/app_interaction.js";
import { demo } from "@vease_demos/demo";
import { setModelPolyhedraVertexAttribute } from "#ogw_e2e/data/index.js";

// Away from the well, for the menu not to hide it
const POINT = { x: 800, y: 480 };
// In meters, less than next to the well: the drop is seen further from it
const MAXIMUM = 5;
const MIDDLE_RATIO = 0.5;
const STEP_RATIOS = [MIDDLE_RATIO, 1];

// The model colored by the drop of the water level around a well, over twenty years of pumping
async function prepareDrawdown(window: Page): Promise<void> {
  await prepareModel(window);
  await openModelComponentsTree(window, MODEL.type, MODEL.name);
  await openModelComponentContextMenu(window, "Blocks");
  await setModelPolyhedraVertexAttribute(window, "drawdown", { max: MAXIMUM });
  await closeAllMenus(window);
  await closeModelComponentsTree(window, MODEL.type, MODEL.name);
}

demo("dataStyle.coloring.timeStep", {
  prepare: prepareDrawdown,
  play: async (tools) => {
    const { camera, hand } = tools;
    const settings = await openSettings(tools, POINT, "modelStyleMenu");
    await hand.click(settings.getByTestId("modelTab_type"));
    const slider = settings.getByTestId("timeStepSlider").filter({ visible: true });
    await slider.waitFor();
    await camera.settle();
    for (const ratio of STEP_RATIOS) {
      // oxlint-disable no-await-in-loop
      await hand.moveTo(slider.locator(".v-slider-thumb"));
      await hand.drag(await sliderPoint(slider, ratio));
      await camera.settle();
      await camera.hold(RESULT_MS);
      // oxlint-enable no-await-in-loop
    }
  },
});
