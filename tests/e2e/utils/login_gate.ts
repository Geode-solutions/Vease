// The login gate of the browser build, for the e2e tests that sign the tab in another way

// Third party imports
import { type Page, expect } from "@playwright/test";

// Local imports
import { navigateToAccountPage, navigateToViewerPage } from "@vease_tests/utils/navigate";
import { browserNeedsSession } from "@vease_tests/utils/navigate_session";

/* A browser build requires the login on CI only (requireLogin in nuxt.config.ts): there the tab is
   signed in as the CI user, so it logs out first, and the controller login is what shows the app
   again. The top bar stays out of the gate: launcherScroll (the launcher around the login form) is
   the gate's own marker */
async function logOutWhenLoginRequired(window: Page): Promise<void> {
  if (!browserNeedsSession()) {
    return;
  }
  await navigateToAccountPage(window);
  await window.getByRole("button", { name: "Logout" }).click();

  await expect(window.getByTestId("eMailInput")).toBeVisible();
  await expect(window.getByTestId("launcherScroll")).toBeVisible();
}

// Back on the viewer after a logout from the account page, which shows the email of the account
async function backToViewerWhenLoginRequired(window: Page): Promise<void> {
  if (!browserNeedsSession()) {
    return;
  }
  await navigateToViewerPage(window);
}

export { backToViewerWhenLoginRequired, logOutWhenLoginRequired };
