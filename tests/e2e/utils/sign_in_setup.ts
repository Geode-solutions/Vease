// Only the untraced sign-in-cloud setup project fills the sign-in form, see navigate_session.ts

// Third party imports
import { type Browser, type Page, expect } from "@playwright/test";

// Local imports
import { MILLISECONDS, WAIT_TIMES } from "./navigate_config";
import { cloudAppUrl, navigateToCloudApp } from "./navigate_cloud";
import { newBrowserPage } from "./navigate_page";
import { saveSession } from "./navigate_session";

// Constants
const SECONDS_BEFORE_SIGN_IN = 2;

async function signInToCloudApp(page: Page): Promise<void> {
  const email = process.env.GEODE_USER_EMAIL ?? "";
  const password = process.env.GEODE_USER_PASSWORD ?? "";
  if (email === "" || password === "") {
    throw new Error(
      "The cloud tests sign in to Vease: set GEODE_USER_EMAIL and GEODE_USER_PASSWORD",
    );
  }
  await page.getByTestId("eMailInput").getByRole("textbox").fill(email);
  await page.getByTestId("passwordInput").getByRole("textbox").fill(password);
  await page.waitForTimeout(SECONDS_BEFORE_SIGN_IN * MILLISECONDS);
  await page.getByTestId("signInButton").click();
  // The form gives way to the Load button once the user is signed in
  await expect(page.getByTestId("loadAppButton"), "Sign in failed").toBeVisible({
    timeout: WAIT_TIMES.cloud,
  });
}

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
