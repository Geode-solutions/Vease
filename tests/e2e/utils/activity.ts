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

// Hides every source but the back. The other sources depend on the mode: the app source only logs the launch of the
// Microservices by the app server (none on cloud), the api source only exists signed in, with more requests on cloud
async function showOnlyBackSource(window: Page): Promise<void> {
  const otherSources = window
    .getByTestId("activity")
    .locator('[data-testid^="activitySource-"]:not([data-testid="activitySource-back"])');
  for (const source of await otherSources.all()) {
    // oxlint-disable-next-line no-await-in-loop -- one after the other: each click re-renders the chips
    await source.click();
  }
}

// Picks a status of the status filter select, by its title
async function showStatus(window: Page, status: string): Promise<void> {
  await window.getByTestId("activityStatusFilter").click();
  await window.getByRole("option", { name: status, exact: true }).click();
}

export {
  activityRows,
  firstVisibleRowId,
  maskRunDetails,
  openActivity,
  showOnlyBackSource,
  showStatus,
  unseenErrorsBadge,
};
