// Only the untraced setup projects fill the sign-in form, see navigate_session.ts

// Node imports
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

// Third party imports
import { type Browser, type Page, expect } from "@playwright/test";

import { runBrowser } from "@geode/opengeodeweb-front/server/utils/scripts.js";

// Local imports
import { assertUserCredentials, fillAndSubmitSignIn } from "./navigate_sign_in";
import { cloudAppUrl, navigateToCloudApp } from "./navigate_cloud";
import { WAIT_TIMES } from "./navigate_config";
import { apiStoreBaseUrl } from "./pinia";
import { isSet } from "./cloud_api_branch";
import { newBrowserPage } from "./navigate_page";
import { runDesktopBuild } from "./navigate_desktop";
import { saveDesktopSession } from "./navigate_desktop_session";
import { saveSession } from "./navigate_session";

async function signInToCloudApp(page: Page): Promise<void> {
  await fillAndSubmitSignIn(page);
  // The form gives way to the Load button once the user is signed in
  await expect(page.getByTestId("loadAppButton"), "Sign in failed").toBeVisible({
    timeout: WAIT_TIMES.cloud,
  });
}

async function signInToBrowserApp(page: Page): Promise<void> {
  await fillAndSubmitSignIn(page);
  // The form gives way once the user is signed in and verified
  await expect(
    page.getByTestId("eMailInput"),
    "Sign in failed: check GEODE_USER_EMAIL and GEODE_USER_PASSWORD",
  ).toBeHidden({ timeout: WAIT_TIMES.browser });
}

// The global setup chose this Cloud-API (global_setup.ts).
// An app that calls another one would run the tests against the wrong api.
async function expectChosenCloudApi(window: Page): Promise<void> {
  const url = process.env.NUXT_PUBLIC_CLOUD_API_URL;
  if (!isSet(url)) {
    return;
  }
  expect(await apiStoreBaseUrl(window), "The app does not use the branch Cloud-API").toBe(url);
}

async function signInAndSaveSession(browser: Browser): Promise<void> {
  assertUserCredentials();
  const page = await newBrowserPage(browser);
  try {
    await navigateToCloudApp(page, cloudAppUrl());
    await signInToCloudApp(page);
    await saveSession(page, "cloud");
  } finally {
    await page.context().close();
  }
}

async function signInBrowserAndSaveSession(browser: Browser): Promise<void> {
  assertUserCredentials();
  const { port, stop } = await runBrowser("preview:browser");
  const appUrl = `http://localhost:${port}`;
  const page = await newBrowserPage(browser);
  try {
    await page.goto(appUrl);
    await signInToBrowserApp(page);
    await expectChosenCloudApi(page);
    await saveSession(page, "browser");
  } finally {
    await page.context().close();
    await stop();
  }
}

async function signInDesktopAndSaveSession(): Promise<void> {
  assertUserCredentials();
  const previousUserData = process.env.VEASE_E2E_USER_DATA;
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), "vease-desktop-setup-"));
  process.env.VEASE_E2E_USER_DATA = userDataDir;
  try {
    const { electronApp, firstWindow } = await runDesktopBuild({ useSavedSession: false });
    try {
      await expectChosenCloudApi(firstWindow);
      await saveDesktopSession(firstWindow);
    } finally {
      await electronApp.close();
    }
  } finally {
    if (previousUserData === undefined) {
      delete process.env.VEASE_E2E_USER_DATA;
    } else {
      process.env.VEASE_E2E_USER_DATA = previousUserData;
    }
    fs.rmSync(userDataDir, { recursive: true, force: true });
  }
}

export { signInAndSaveSession, signInBrowserAndSaveSession, signInDesktopAndSaveSession };
