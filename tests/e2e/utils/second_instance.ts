// Third party imports
import { type Page, expect } from "@playwright/test";

// Local imports
import { expandMainObjectTree } from "#ogw_e2e/object_trees/main_object_tree.js";
import { runDesktopBuild } from "@vease_tests/utils/navigate_desktop";

// A second Vease instance opened by a suite: a second desktop app, or a second browser tab
interface SecondInstance {
  close: (() => Promise<void>) | undefined;
  window: Page | undefined;
}

function createSecondInstance(): SecondInstance {
  return { close: undefined, window: undefined };
}

// Desktop: both instances share the same config folder (the worker one, set in process.env by the fixture)
async function openSecondApp(mode: string, window: Page, instance: SecondInstance): Promise<Page> {
  if (mode === "DESKTOP") {
    const { electronApp, firstWindow } = await runDesktopBuild();
    instance.close = async (): Promise<void> => {
      await electronApp.close();
    };
    return firstWindow;
  }
  const page = await window.context().newPage();
  await page.goto(window.url());
  instance.close = async (): Promise<void> => {
    await page.close();
  };
  return page;
}

async function closeSecond(instance: SecondInstance): Promise<void> {
  await instance.close?.();
  instance.close = undefined;
  instance.window = undefined;
}

function getSecondWindow(instance: SecondInstance): Page {
  if (!instance.window) {
    throw new Error("Second instance is not running");
  }
  return instance.window;
}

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

export {
  closeSecond,
  createSecondInstance,
  expectOnlyGeodeObjectType,
  getSecondWindow,
  openSecondApp,
};
export type { SecondInstance };
