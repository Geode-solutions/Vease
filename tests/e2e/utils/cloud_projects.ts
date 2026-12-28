// The cloud projects of the signed in user, through the menu and the dialogs of the app

// Third party imports
import { type Locator, type Page, expect } from "@playwright/test";

// Local imports
import { closeFeedbackSnackbar } from "#ogw_e2e/app_interaction.js";
import { waitForActionSettled } from "#ogw_e2e/wait_for_action_settled.js";

// An export, or an import, and its transfer to or from the storage
const TRANSFER_TIMEOUT_MS = 60_000;

async function clickProjectMenuEntry(window: Page, testId: string): Promise<void> {
  await window.getByTestId("projectMenuButton").click();
  await waitForActionSettled(window);
  await window.getByTestId(testId).click();
}

async function expectFeedback(window: Page, message: string): Promise<void> {
  await expect(window.getByTestId("feedbackSnackbar").filter({ hasText: message })).toBeVisible({
    timeout: TRANSFER_TIMEOUT_MS,
  });
}

async function saveToCloud(window: Page, name: string): Promise<void> {
  await clickProjectMenuEntry(window, "saveCloudProjectButton");
  await window.getByTestId("cloudSaveName").getByRole("textbox").fill(name);
  await window.getByTestId("cloudSaveSubmit").click();
  await expectFeedback(window, "Project saved to the cloud");
  await closeFeedbackSnackbar(window);
}

function cloudProjectRow(window: Page, name: string): Locator {
  return window.getByTestId("cloudProjectRow").filter({ hasText: name });
}

async function expectProjectLoaded(window: Page): Promise<void> {
  await expectFeedback(window, "Project imported successfully");
  await waitForActionSettled(window);
  await closeFeedbackSnackbar(window);
}

async function openFromCloud(window: Page, name: string): Promise<void> {
  await clickProjectMenuEntry(window, "openCloudProjectButton");
  await cloudProjectRow(window, name).getByTestId("cloudProjectImport").click();
  await expectProjectLoaded(window);
}

// The link the owner copies from the share dialog
async function cloudProjectLink(window: Page): Promise<string> {
  await clickProjectMenuEntry(window, "shareCloudProjectButton");
  const link = await window.getByTestId("cloudShareLink").textContent();
  await window.getByTestId("cloudDialogClose").click();
  if (link === null) {
    throw new Error("The share dialog shows no link");
  }
  return link;
}

async function openCloudProjectLink(window: Page, link: string): Promise<void> {
  await window.goto(link);
  await expectProjectLoaded(window);
}

// Closes the dialog too: it lists the other projects of the account
async function deleteFromCloud(window: Page, name: string): Promise<void> {
  await clickProjectMenuEntry(window, "openCloudProjectButton");
  await cloudProjectRow(window, name).getByTestId("cloudProjectDelete").click();
  await window.getByTestId("cloudConfirmSubmit").click();
  await expectFeedback(window, "The project was deleted from the cloud");

  await expect(cloudProjectRow(window, name)).toHaveCount(0);

  await window.getByTestId("cloudDialogClose").click();
  await closeFeedbackSnackbar(window);
}

export { cloudProjectLink, deleteFromCloud, openCloudProjectLink, openFromCloud, saveToCloud };
