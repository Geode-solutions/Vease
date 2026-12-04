// The sign-in-cloud setup project (sign_in.setup.ts): signs in through the form once, with tracing, video and
// Screenshots off in its project, and saves the session the cloud tests restore (navigate_session.ts)

// Third party imports
import type { Browser } from "@playwright/test";

// Local imports
import { cloudAppUrl, navigateToCloudApp, signInToCloudApp } from "./navigate_cloud";
import { newBrowserPage } from "./navigate_page";
import { saveSession } from "./navigate_session";

async function signInAndSaveSession(browser: Browser): Promise<void> {
  const page = await newBrowserPage(browser);
  try {
    await navigateToCloudApp(page, cloudAppUrl());
    await signInToCloudApp(page);
    await saveSession(page);
  } finally {
    await page.context().close();
  }
}

export { signInAndSaveSession };
