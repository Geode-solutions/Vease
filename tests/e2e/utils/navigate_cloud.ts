// Node imports
import { execSync } from "node:child_process";
import { setTimeout } from "node:timers/promises";

// Third party imports
import { type Browser, type Page, expect } from "@playwright/test";
import { consola } from "consola";

// Local imports
import { MILLISECONDS, WAIT_TIMES } from "./navigate_config";
import { newBrowserPage } from "./navigate_page";
import { savedSessionPath } from "./navigate_session";

// Constants
const SECONDS_NAVIGATION_TIMEOUT = 5;
const MAX_NAVIGATION_ATTEMPTS = 10;
const SECONDS_BEFORE_SIGN_IN = 2;

function errorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }
  return String(error);
}

function cloudAppUrl(): string {
  let prefix = "";
  const branch = execSync("git branch --show-current", {
    encoding: "utf8",
  }).trim();
  consola.info("Current branch:", branch);
  if (branch === "next") {
    prefix = "next.";
  }
  return `https://${prefix}vease.geode-solutions.com`;
}

async function navigateToCloudApp(page: Page, url: string, attempt = 1): Promise<void> {
  consola.info(`Navigating to ${url}: attempt ${attempt}/${MAX_NAVIGATION_ATTEMPTS}`);
  try {
    await page.goto(url, {
      waitUntil: "domcontentloaded",
      timeout: SECONDS_NAVIGATION_TIMEOUT * MILLISECONDS,
    });
  } catch (error) {
    consola.info(`Attempt ${attempt} failed: ${errorMessage(error)}`);
    if (attempt >= MAX_NAVIGATION_ATTEMPTS) {
      throw new Error(`Failed to reach ${url} after ${MAX_NAVIGATION_ATTEMPTS} attempts`, {
        cause: error,
      });
    }
    await setTimeout(MILLISECONDS);
    await navigateToCloudApp(page, url, attempt + 1);
    return;
  }
  consola.info("Navigated to", page.url());
}

// Only for the sign-in setup project, whose project records no trace: the form fill would write the password in it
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

// The cloud app waits for the signed in user to load it: the session saved by the sign-in setup project is restored
async function loadCloudApp(page: Page): Promise<void> {
  const loadAppButton = page.getByTestId("loadAppButton");
  await expect(
    loadAppButton,
    "Not signed in: the session saved by the sign-in-cloud setup project was not restored",
  ).toBeVisible({ timeout: WAIT_TIMES.cloud });
  await loadAppButton.click();
  consola.info(`Waiting up to ${WAIT_TIMES.cloud / MILLISECONDS} seconds for the app to load...`);
  await expect(page.getByTestId("layoutImportButton")).toBeEnabled({ timeout: WAIT_TIMES.cloud });
  await page.waitForFunction(() => document.readyState === "complete");
}

async function openCloudApp(
  browser: Browser,
): Promise<{ window: Page; cleanup: () => Promise<void> }> {
  const page = await newBrowserPage(browser, savedSessionPath());
  await navigateToCloudApp(page, cloudAppUrl());
  await loadCloudApp(page);

  return {
    window: page,
    cleanup: async (): Promise<void> => {
      await page.close();
      await browser.close();
    },
  };
}

export { cloudAppUrl, navigateToCloudApp, openCloudApp, signInToCloudApp };
