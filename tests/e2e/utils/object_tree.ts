// Third party imports
import type { Page } from "@playwright/test";

// Local imports
import {
  brepGeodeObjectType,
  defaultDataName,
  polygonalSurfaceGeodeObjectType,
} from "#ogw_e2e/constants.js";
import { closeAllMenus, moveMouseOutOfTheWay } from "#ogw_e2e/app_interaction.js";
import {
  getModelComponentsObjectTree,
  openModelComponentsTree,
  toggleModelTreeRow,
} from "#ogw_e2e/object_trees/model_components_object_tree.js";
import { openDataContextMenu } from "#ogw_e2e/object_trees/main_object_tree.js";

async function openMeshMenu(window: Page): Promise<void> {
  await closeAllMenus(window);
  await openDataContextMenu(window, polygonalSurfaceGeodeObjectType, defaultDataName);
}

async function toggleModelCorners(window: Page): Promise<void> {
  await closeAllMenus(window);
  if (!(await getModelComponentsObjectTree(window).first().isVisible())) {
    await openModelComponentsTree(window, brepGeodeObjectType, defaultDataName);
  }
  await toggleModelTreeRow(window, "Corners");
  await moveMouseOutOfTheWay(window);
}

export { openMeshMenu, toggleModelCorners };
