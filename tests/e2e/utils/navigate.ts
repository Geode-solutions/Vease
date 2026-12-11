// Third party imports
import { type Browser, type Page, expect } from "@playwright/test";
import type { ElectronApplication } from "playwright";
import { consola } from "consola";

import { runBrowser } from "@geode/opengeodeweb-front/server/utils/scripts.js";

// Local imports
import { MILLISECONDS, WAIT_TIMES } from "./navigate_config";
import { browserNeedsSession, browserSession, savedSessionPath } from "./navigate_session";
import { newBrowserPage } from "./navigate_page";
import { openCloudApp } from "./navigate_cloud";
import { runDesktopBuild } from "./navigate_desktop";
import { waitForAppReady } from "./navigate_ready";

async function openBrowserApp(
  browser: Browser,
): Promise<{ window: Page; cleanup: () => Promise<void> }> {
  if (browserNeedsSession()) {
    savedSessionPath("browser");
  }
  const { port, stop } = await runBrowser("preview:browser");
  const appUrl = `http://localhost:${port}`;
  const page = await newBrowserPage(browser, browserSession(appUrl));
  try {
    await page.goto(appUrl);
    consola.info("Navigated to", page.url());
    consola.info(`Waiting for ${WAIT_TIMES.browser / MILLISECONDS} seconds for the app to load...`);
    await waitForAppReady(appUrl, WAIT_TIMES.browser);
    await page.waitForFunction(() => document.readyState === "complete");
    // The server answers before the microservices are up: on a cold Windows runner, Import stays disabled for a while
    await expect(page.getByTestId("layoutImportButton")).toBeEnabled({
      timeout: WAIT_TIMES.browser,
    });
  } catch (error) {
    await page.close();
    await browser.close();
    await stop();
    throw error;
  }

  return {
    window: page,
    cleanup: async (): Promise<void> => {
      await page.close();
      await browser.close();
      await stop();
    },
  };
}

async function navigateToApp(
  mode: string,
  launchBrowser: () => Promise<Browser>,
): Promise<{ window: Page; cleanup: () => Promise<void>; electronApp?: ElectronApplication }> {
  consola.info(`Testing app in ${mode} mode`);
  // The desktop app is driven through Electron: no browser is launched
  if (mode === "DESKTOP") {
    const { electronApp, firstWindow } = await runDesktopBuild();
    consola.info(`Waiting for ${WAIT_TIMES.desktop / MILLISECONDS} seconds for the app to load...`);
    await firstWindow.waitForFunction(() => document.readyState === "complete");
    return {
      window: firstWindow,
      electronApp,
      cleanup: async (): Promise<void> => {
        await electronApp.close();
      },
    };
  }
  if (mode === "CLOUD") {
    return openCloudApp(await launchBrowser());
  }
  if (mode === "BROWSER") {
    return openBrowserApp(await launchBrowser());
  }
  throw new Error(`Unknown mode: ${mode}`);
}

async function navigateToViewerPage(window: Page): Promise<void> {
  const viewerNavButton = window.getByTestId("viewerNavButton");
  await viewerNavButton.click();
}
async function navigateToDataManagerPage(window: Page): Promise<void> {
  const dataManagerNavButton = window.getByTestId("dataManagerNavButton");
  await dataManagerNavButton.click();
}
async function navigateToExtensionsPage(window: Page): Promise<void> {
  const extensionsNavButton = window.getByTestId("extensionsNavButton");
  await extensionsNavButton.click();
}
async function navigateToAccountPage(window: Page): Promise<void> {
  const accountNavButton = window.getByTestId("accountNavButton");
  await accountNavButton.click();
}
async function navigateToInfosPage(window: Page): Promise<void> {
  const infosNavButton = window.getByTestId("infosNavButton");
  await infosNavButton.click();
}
async function navigateToDataManagerTab(window: Page, tabId: string): Promise<void> {
  const dataManagerTabButton = window.getByTestId(`dataManagerTab-${tabId}`);
  await dataManagerTabButton.click();
}

export {
  navigateToApp,
  navigateToAccountPage,
  navigateToDataManagerPage,
  navigateToDataManagerTab,
  navigateToExtensionsPage,
  navigateToInfosPage,
  navigateToViewerPage,
};
