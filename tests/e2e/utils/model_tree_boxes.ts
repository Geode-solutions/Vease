// Third party imports
import type { Locator, Page } from "@playwright/test";

// Local imports
import { getModelComponentsObjectTree } from "#ogw_e2e/object_trees/model_components_object_tree.js";
import { waitForActionSettled } from "#ogw_e2e/wait_for_action_settled.js";

// Longer than the delay before a hovered model is highlighted in the viewer
const HIGHLIGHT_DELAY_MS = 500;
// Distance between the header hovered and the close button, on its left
const CLOSE_BUTTON_MARGIN_PX = 40;
const HEADER_MIDDLE_PX = 16;

function getModelTreeBoxes(window: Page): Locator {
  return window.locator(".tree-box").filter({ has: getModelComponentsObjectTree(window) });
}

// Hovers the header right next to the close button, the way one aims at it
async function hoverNextToCloseButton(window: Page, boxIndex = 0): Promise<void> {
  const header = getModelTreeBoxes(window).nth(boxIndex).locator(".tree-box-header");
  const box = await header.boundingBox();
  if (box === null) {
    throw new Error("The model tree header is not displayed.");
  }
  await header.hover({
    position: { x: box.width - CLOSE_BUTTON_MARGIN_PX, y: HEADER_MIDDLE_PX },
  });
  await window.waitForTimeout(HIGHLIGHT_DELAY_MS);
  await waitForActionSettled(window);
}

export { getModelTreeBoxes, hoverNextToCloseButton };
