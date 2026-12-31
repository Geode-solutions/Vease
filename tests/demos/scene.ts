// The model shown in the demos, and the steps they share
import path from "node:path";

import type { Locator, Page } from "@playwright/test";

import {
  closeModelComponentsTree,
  openModelComponentsTree,
  toggleModelTreeRow,
} from "#ogw_e2e/object_trees/model_components_object_tree.js";
import { colorUnits, loadDemoData, showVolume } from "./data";
import type { DemoTools } from "./demo";
import type { Point } from "./hand";
import { clickAway } from "./menus";
import { importProject } from "@vease_tests/utils/project_interaction";
import { waitForActionSettled } from "#ogw_e2e/wait_for_action_settled.js";

const MODEL_PROJECT = path.join(import.meta.dirname, "..", "..", "demo-results", "model.vease");
const MODEL = { file: "pukekohe.og_strm", type: "StructuralModel", name: "Pukekohe" };
// Where the model is drawn once prepared
const MODEL_AREA = { x: 525, y: 280, width: 885, height: 625 };
// The graduations of the grid scale, once shown
const SCALE_AREA = { x: 620, y: 600, width: 800, height: 450 };
// On the left of a block of the front, which stays visible next to a menu
const BLOCK: Point = { x: 760, y: 850 };
// Next to the model, where a right click opens the menu of the scene
const BACKGROUND: Point = { x: 620, y: 330 };
const READING_MS = 900;
const RESULT_MS = 1500;

// The model with its units in color, without the surfaces that cover them. Made once by model.setup.ts
async function buildModel(window: Page): Promise<void> {
  await loadDemoData(window, MODEL.file);
  await openModelComponentsTree(window, MODEL.type, MODEL.name);
  await toggleModelTreeRow(window, "Surfaces");
  await toggleModelTreeRow(window, "Corners");
  await closeModelComponentsTree(window, MODEL.type, MODEL.name);
  await colorUnits(window, MODEL.name);
  await showVolume(window);
}

// Every demo opens the project of the model: much faster than making it again
async function prepareModel(window: Page): Promise<void> {
  await importProject(window, MODEL_PROJECT);
  await clickAway(window);
}

// The model with the grid scale, for the texts drawn in the view
async function prepareScale(window: Page): Promise<void> {
  await prepareModel(window);
  await window.getByTestId("gridScaleButton").click();
  await waitForActionSettled(window);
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

// Opens a tool of the create tools panel
async function openCreateTool(tools: DemoTools, toolId: string): Promise<void> {
  const { window, camera, hand } = tools;
  await clickToolbar(tools, "createButton");
  const panel = window.getByTestId("createToolsPanel");
  await panel.waitFor();
  await camera.settle();
  await camera.focus(panel);
  await hand.click(window.getByTestId(`createToolCard-${toolId}`));
  await camera.settle();
  await camera.hold(READING_MS);
}

// Creates the object of the open tool, whose panel only closes once it is created
async function submitCreateTool({ window, camera, hand }: DemoTools): Promise<void> {
  const submitButton = window.getByTestId("submitButton");
  await hand.click(submitButton);
  await submitButton.waitFor({ state: "hidden" });
  await camera.settle();
}

// Creates an object from points picked in the view
async function createByPicking(tools: DemoTools, toolId: string, points: Point[]): Promise<void> {
  const { window, camera, hand } = tools;
  await openCreateTool(tools, toolId);
  await hand.click(window.getByTestId("pickButton"));
  await camera.settle();
  await camera.wide();
  for (const point of points) {
    // oxlint-disable no-await-in-loop
    await hand.click(point);
    await camera.settle();
    // oxlint-enable no-await-in-loop
  }
  await hand.click(window.getByTestId("pickingActiveChip"));
  await camera.settle();
  await submitCreateTool(tools);
  await camera.focus(MODEL_AREA);
  await camera.hold(RESULT_MS);
}

// Opens the context menu of the object under a point of the view, then the settings behind one of its buttons
async function openSettings(
  { window, camera, hand }: DemoTools,
  point: Point,
  menuTestId: string,
): Promise<Locator> {
  await camera.hold(READING_MS);
  await hand.rightClick(point);
  const menu = window.getByTestId(menuTestId);
  await menu.waitFor();
  await camera.settle();
  await hand.click(menu.getByTestId("circularMenuItemButton"));
  const settings = menu.locator(".menu-options");
  await settings.waitFor();
  await camera.settle();
  await camera.focus(settings, MODEL_AREA);
  await camera.hold(READING_MS);
  return settings;
}

// Turns the visibility of the open settings to its other state and back
async function toggleVisibility({ camera, hand }: DemoTools, settings: Locator): Promise<void> {
  const visibility = settings.locator(".v-switch__track").filter({ visible: true });
  await hand.click(visibility);
  await camera.settle();
  await camera.hold(RESULT_MS);
  await hand.click(visibility);
  await camera.settle();
  await camera.hold(READING_MS);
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
  BACKGROUND,
  BLOCK,
  MODEL,
  MODEL_AREA,
  MODEL_PROJECT,
  READING_MS,
  RESULT_MS,
  SCALE_AREA,
  buildModel,
  clickToolbar,
  createByPicking,
  openCreateTool,
  openPanel,
  openSettings,
  prepareModel,
  prepareScale,
  sliderPoint,
  submitCreateTool,
  toggleVisibility,
};
