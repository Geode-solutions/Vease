// Third party imports
import { type Page, expect } from "@playwright/test";

// Local imports
import { closeAllMenus } from "#ogw_e2e/app_interaction.js";
import { sceneContextMenu } from "#ogw_e2e/viewer_interaction.js";
import { setColorInputText } from "#ogw_e2e/data/helpers/color_picker.js";
import { waitForActionSettled } from "#ogw_e2e/wait_for_action_settled.js";

async function openSceneMenuItem(window: Page, menuTestId: string): Promise<void> {
  await sceneContextMenu(window);
  await window.getByTestId(menuTestId).click();
  await waitForActionSettled(window);
}

async function setSceneTextStyle(window: Page, color: string, font: string): Promise<void> {
  await openSceneMenuItem(window, "sceneTextMenu");
  await setColorInputText(window, color);
  await window.getByTestId("sceneFontFamilySelect").click();
  await window.getByRole("option", { name: font }).click();
  await waitForActionSettled(window);
  await closeAllMenus(window);
}

async function expectFirstPlaneOrigin(window: Page, [x, y, z]: readonly number[]): Promise<void> {
  const inputs = window
    .getByTestId("planeCard")
    .first()
    .getByTestId("planeOriginInput")
    .locator("input");

  await expect(inputs.nth(0)).toHaveValue(String(x));
  await expect(inputs.nth(1)).toHaveValue(String(y));
  await expect(inputs.nth(2)).toHaveValue(String(z));
}

// Opens the z scaling panel to read its value, then closes it again
async function expectZScaling(window: Page, zScaleValue: number): Promise<void> {
  await closeAllMenus(window);
  await window.getByTestId("zScalingButton").click();
  await waitForActionSettled(window);
  const input = window.getByTestId("zScaleInput").locator("input");

  await expect(input).toHaveValue(String(zScaleValue));

  await window.getByTestId("zScalingButton").click();
  await waitForActionSettled(window);
  await expect(input).toBeHidden();
}

export { expectFirstPlaneOrigin, expectZScaling, openSceneMenuItem, setSceneTextStyle };
