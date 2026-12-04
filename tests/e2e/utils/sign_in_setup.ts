// Only the untraced setup projects fill the sign-in form, see navigate_session.ts

// Node imports
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

// Third party imports
import { type Browser, type Page, expect } from "@playwright/test";
import kill from "kill-port";

import { runBrowser } from "@geode/opengeodeweb-front/server/utils/scripts.js";

// Local imports
import { cloudAppUrl, navigateToCloudApp } from "./navigate_cloud";
import { fillAndSubmitSignIn, getUserCredentials } from "./navigate_sign_in";
import { WAIT_TIMES } from "./navigate_config";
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

async function signInAndSaveSession(browser: Browser): Promise<void> {
  getUserCredentials();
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
  getUserCredentials();
  const nuxtPort = await runBrowser("preview:browser");
  const appUrl = `http://localhost:${nuxtPort}`;
  const page = await newBrowserPage(browser);
  try {
    await page.goto(appUrl);
    await signInToBrowserApp(page);
    await saveSession(page, "browser");
  } finally {
    await page.context().close();
    await kill(nuxtPort);
  }
}

async function signInDesktopAndSaveSession(): Promise<void> {
  getUserCredentials();
  const previousUserData = process.env.VEASE_E2E_USER_DATA;
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), "vease-desktop-setup-"));
  process.env.VEASE_E2E_USER_DATA = userDataDir;
  try {
    const { electronApp, firstWindow } = await runDesktopBuild({ useSavedSession: false });
    try {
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
