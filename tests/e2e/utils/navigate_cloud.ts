// Node imports
import { execSync } from "node:child_process";
import { setTimeout } from "node:timers/promises";

// Third party imports
import { type Browser, type Page, expect } from "@playwright/test";
import { consola } from "consola";

// Local imports
import { MILLISECONDS, WAIT_TIMES } from "./navigate_config";
import { isCloudRunResponse, saveInstanceToken } from "./instance_token";
import { newBrowserPage } from "./navigate_page";
import { savedSessionPath } from "./navigate_session";

// Constants
const SECONDS_NAVIGATION_TIMEOUT = 5;
const MAX_NAVIGATION_ATTEMPTS = 10;

function errorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }
  return String(error);
}

// Only master is released on the production site: a branch is tested on the next one, which it will be merged into
function cloudAppUrl(): string {
  let prefix = "";
  const branch = execSync("git branch --show-current", {
    encoding: "utf8",
  }).trim();
  consola.info("Current branch:", branch);
  if (branch !== "" && branch !== "master") {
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

// The cloud app waits for the signed in user to load it: the session saved by the sign-in setup project is restored
async function loadCloudApp(page: Page): Promise<void> {
  const loadAppButton = page.getByTestId("loadAppButton");
  await expect(
    loadAppButton,
    "Not signed in: the session saved by the sign-in-cloud setup project was not restored",
  ).toBeVisible({ timeout: WAIT_TIMES.cloud });
  const [cloudRunResponse] = await Promise.all([
    page.waitForResponse(isCloudRunResponse, { timeout: WAIT_TIMES.cloud }),
    loadAppButton.click(),
  ]);
  await saveInstanceToken(page, cloudRunResponse);
  consola.info(`Waiting up to ${WAIT_TIMES.cloud / MILLISECONDS} seconds for the app to load...`);
  await expect(page.getByTestId("layoutImportButton")).toBeEnabled({ timeout: WAIT_TIMES.cloud });
  await page.waitForFunction(() => document.readyState === "complete");
}

async function openCloudApp(
  browser: Browser,
): Promise<{ window: Page; cleanup: () => Promise<void> }> {
  const page = await newBrowserPage(browser, savedSessionPath("cloud"));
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

export { cloudAppUrl, navigateToCloudApp, openCloudApp };
