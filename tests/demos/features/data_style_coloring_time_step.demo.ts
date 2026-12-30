import { RESULT_MS, openSettings, sliderPoint } from "@vease_demos/scene";
import {
  closeModelComponentsTree,
  expandMeshComponentType,
  getModelComponentsObjectTree,
  openModelComponentTypeContextMenu,
  openModelComponentsTree,
} from "#ogw_e2e/object_trees/model_components_object_tree.js";
import { resetCamera, rotateCamera } from "#ogw_e2e/camera_interaction.js";
import { CENTER } from "@vease_demos/coloring";
import type { Page } from "@playwright/test";
import { closeAllMenus } from "#ogw_e2e/app_interaction.js";
import { demo } from "@vease_demos/demo";
import { hideObjectInTree } from "#ogw_e2e/object_trees/common.js";
import { loadOgwTestDatas } from "@vease_tests/utils/load";
import { setModelPolygonsPolygonAttribute } from "#ogw_e2e/data/index.js";

const MODEL = { file: "model_time_series.og_brep", type: "BRep", name: "model_time_series" };
const VIEW_DRAG = { x: -190, y: -230 };
const MIDDLE_RATIO = 0.5;
const STEP_RATIOS = [MIDDLE_RATIO, 1];

// Its surfaces colored by a temperature that changes over time
async function prepareTimeSeries(window: Page): Promise<void> {
  await loadOgwTestDatas(window, [MODEL.file]);
  await openModelComponentsTree(window, MODEL.type, MODEL.name);
  await hideObjectInTree(window, "Blocks", undefined, getModelComponentsObjectTree(window));
  await expandMeshComponentType(window, "Surfaces");
  await openModelComponentTypeContextMenu(window, "Surfaces");
  await setModelPolygonsPolygonAttribute(window, "temperature");
  await closeAllMenus(window);
  await closeModelComponentsTree(window, MODEL.type, MODEL.name);
  await resetCamera(window);
  await rotateCamera(window, VIEW_DRAG.x, VIEW_DRAG.y);
}

demo("dataStyle.coloring.timeStep", {
  prepare: prepareTimeSeries,
  play: async (tools) => {
    const { camera, hand } = tools;
    const settings = await openSettings(tools, CENTER, "modelStyleMenu");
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
