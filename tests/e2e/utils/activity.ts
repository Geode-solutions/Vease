// Third party imports
import { type Locator, type Page, expect } from "@playwright/test";

function activityRows(window: Page): Locator {
  return window.getByTestId("activity").getByTestId("activityRow");
}

function unseenErrorsBadge(window: Page): Locator {
  return window.getByTestId("activityNavButtonBadge").locator(".v-badge__badge");
}

async function openActivity(window: Page): Promise<void> {
  await window.getByTestId("activityNavButton").click();

  await expect(window.getByTestId("activity")).toBeVisible();
}

// Times, durations, counts and temporary paths change at every run
function maskRunDetails(window: Page, locators: Locator[]): void {
  locators.push(
    window.locator(".activity-row__time"),
    window.locator(".activity-row__duration"),
    window.locator(".activity-detail"),
    window.locator(".activity-foot"),
  );
}

// The id of the first row shown in the list
async function firstVisibleRowId(window: Page): Promise<string | undefined> {
  const rowId = await window.locator(".activity-list").evaluate((list) => {
    for (const row of list.querySelectorAll<HTMLElement>("[data-entry-id]")) {
      if (row.offsetTop + row.offsetHeight > list.scrollTop) {
        return row.dataset.entryId;
      }
    }
    return undefined;
  });
  return rowId;
}

// Hides every source but the back. The app source only logs the launch of the microservices by the app server:
// On cloud they already run, so there is no app chip. The api source has extra requests on cloud (cloud_api/cloud/run)
async function showOnlyBackSource(window: Page, mode: string): Promise<void> {
  await window.getByTestId("activitySource-viewer").click();
  await window.getByTestId("activitySource-api").click();
  if (mode !== "CLOUD") {
    await window.getByTestId("activitySource-app").click();
  }
}

export {
  activityRows,
  firstVisibleRowId,
  maskRunDetails,
  openActivity,
  showOnlyBackSource,
  unseenErrorsBadge,
};
