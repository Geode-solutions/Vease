// The model shown in the demos, and the steps they share
import type { Locator, Page } from "@playwright/test";

import {
  closeModelComponentsTree,
  openModelComponentContextMenu,
  openModelComponentsTree,
  toggleModelTreeRow,
} from "#ogw_e2e/object_trees/model_components_object_tree.js";
import { resetCamera, rotateCamera } from "#ogw_e2e/camera_interaction.js";
import type { DemoTools } from "./demo";
import { closeAllMenus } from "#ogw_e2e/app_interaction.js";
import { loadVeaseTestDatas } from "@vease_tests/utils/load";
import { setModelColoringStyle } from "#ogw_e2e/data/model/color.js";

const MODEL = { file: "test.og_strm", type: "StructuralModel", name: "test" };
// Where the model is drawn once prepared
const MODEL_AREA = { x: 525, y: 262, width: 825, height: 660 };
// From the top view to the layers and the fault
const VIEW_DRAG = { x: -190, y: -330 };
const READING_MS = 900;
const RESULT_MS = 1500;

// The model with its blocks in color, without the surfaces that cover them
async function prepareModel(window: Page): Promise<void> {
  await loadVeaseTestDatas(window, [MODEL.file]);
  await openModelComponentsTree(window, MODEL.type, MODEL.name);
  await toggleModelTreeRow(window, "Surfaces");
  await toggleModelTreeRow(window, "Corners");
  await openModelComponentContextMenu(window, "Blocks");
  await setModelColoringStyle(window, "Random");
  await closeAllMenus(window);
  await closeModelComponentsTree(window, MODEL.type, MODEL.name);
  await resetCamera(window);
  await rotateCamera(window, VIEW_DRAG.x, VIEW_DRAG.y);
}

// Shows where the button is, then clicks it
async function clickToolbar({ window, camera, hand }: DemoTools, testId: string): Promise<Locator> {
  const button = window.getByTestId(testId);
  await camera.hold(READING_MS);
  await camera.focus(button);
  await hand.click(button);
  return button;
}

// Opens the panel of a tool and gives the time to read it
async function openPanel(tools: DemoTools, testId: string): Promise<[Locator, Locator]> {
  const button = await clickToolbar(tools, testId);
  const panel = tools.window.locator(".tool-panel");
  await panel.waitFor();
  await tools.camera.settle();
  await tools.camera.focus(panel, button);
  await tools.camera.hold(READING_MS);
  return [panel, button];
}

// The point of a slider at a ratio of its length
async function sliderPoint(slider: Locator, ratio: number): Promise<{ x: number; y: number }> {
  const track = await slider.locator(".v-slider-track__background").first().boundingBox();
  if (track === null) {
    throw new Error("The slider has no visible track");
  }
  return { x: track.x + track.width * ratio, y: track.y + track.height / 2 };
}

export {
  MODEL,
  MODEL_AREA,
  READING_MS,
  RESULT_MS,
  clickToolbar,
  openPanel,
  prepareModel,
  sliderPoint,
};
