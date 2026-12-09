// Third party imports
import { type Page, expect } from "@playwright/test";

// Local imports
import { expandMainObjectTree } from "#ogw_e2e/object_trees/main_object_tree.js";

// The main object tree lists the shown geode object type, not the hidden one
async function expectOnlyGeodeObjectType(
  window: Page,
  shownType: string,
  hiddenType: string,
): Promise<void> {
  await expandMainObjectTree(window);
  const treeRows = window.getByTestId("mainObjectTree").getByTestId("treeRowWrapper");

  await expect(treeRows.filter({ hasText: shownType }).first()).toBeVisible();
  await expect(treeRows.filter({ hasText: hiddenType })).toHaveCount(0);
}

export { expectOnlyGeodeObjectType };
