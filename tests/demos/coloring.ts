// The demos of the coloring styles and of the settings of an attribute: the same steps on different objects
import type { Locator, Page } from "@playwright/test";

import { READING_MS, RESULT_MS, openSettings } from "./scene";
import { loadDemoData, showVolume } from "./data";
import type { DemoTools } from "./demo";
import type { Point } from "./hand";
import { closeAllMenus } from "#ogw_e2e/app_interaction.js";
import { openDataContextMenu } from "#ogw_e2e/object_trees/main_object_tree.js";

interface Mesh {
  file: string;
  type: string;
  name: string;
  // The button of the context menu for what is colored
  menu: string;
}

const SURFACE: Mesh = {
  file: "topography.og_tsf3d",
  type: "TriangulatedSurface3D",
  name: "topography",
  menu: "meshPolygonsMenu",
};
const SOLID: Mesh = {
  file: "waipapa.og_tso3d",
  type: "TetrahedralSolid3D",
  name: "waipapa",
  menu: "meshPolyhedraMenu",
};
const GRID: Mesh = {
  file: "grid.og_rgd3d",
  type: "RegularGrid3D",
  name: "grid",
  menu: "meshCellsMenu",
};
const CURVE: Mesh = {
  file: "faults.og_edc3d",
  type: "EdgedCurve3D",
  name: "faults",
  menu: "meshEdgesMenu",
};

// Where a mesh is drawn once prepared
const CENTER: Point = { x: 1000, y: 590 };
// In the square of a color picker
const SATURATION_RATIO = 0.65;
const LIGHTNESS_RATIO = 0.8;

// Loads a mesh and sets it up in its context menu
async function prepareMesh(
  window: Page,
  { file, type, name }: Mesh,
  setUp?: (window: Page) => Promise<void>,
): Promise<void> {
  await loadDemoData(window, file);
  if (setUp) {
    await openDataContextMenu(window, type, name);
    await setUp(window);
    await closeAllMenus(window);
  }
  await showVolume(window);
}

// Chooses an item of a list of the settings
async function chooseIn(
  { window, camera, hand }: DemoTools,
  list: Locator,
  name: string,
): Promise<void> {
  await hand.click(list.filter({ visible: true }));
  const option = window.getByRole("option", { name, exact: true }).filter({ visible: true });
  await option.waitFor();
  await camera.settle();
  await camera.hold(READING_MS);
  await hand.click(option);
  await camera.settle();
}

async function chooseStyle(tools: DemoTools, settings: Locator, style: string): Promise<void> {
  await chooseIn(tools, settings.getByTestId("coloringStyleSelector"), style);
}

async function chooseAttribute(
  tools: DemoTools,
  settings: Locator,
  attribute: string,
): Promise<void> {
  await chooseIn(tools, settings.getByTestId("attributeSelector"), attribute);
}

// Picks a vivid shade in the square of a color picker: a white object has none, whatever its hue
async function pickShade({ camera, hand }: DemoTools, parent: Locator | Page): Promise<void> {
  const square = parent.locator(".v-color-picker-canvas").filter({ visible: true });
  const box = await square.boundingBox();
  if (box === null) {
    throw new Error("The color picker has no visible square");
  }
  await hand.click({
    x: box.x + box.width * SATURATION_RATIO,
    y: box.y + box.height * (1 - LIGHTNESS_RATIO),
  });
  await camera.settle();
}

// Colors a mesh with one of its attributes
async function playAttribute(
  tools: DemoTools,
  { menu }: Mesh,
  { style, attribute }: { style: string; attribute: string },
): Promise<void> {
  const settings = await openSettings(tools, CENTER, menu);
  await chooseStyle(tools, settings, style);
  await chooseAttribute(tools, settings, attribute);
  await tools.camera.hold(RESULT_MS);
}

export {
  CENTER,
  CURVE,
  GRID,
  SOLID,
  SURFACE,
  chooseAttribute,
  chooseIn,
  chooseStyle,
  pickShade,
  playAttribute,
  prepareMesh,
};
export type { Mesh };
