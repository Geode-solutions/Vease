// Third party imports
import type { Browser, BrowserContextOptions, Page } from "@playwright/test";
import { consola } from "consola";

// Local imports
import { LOCALE, PAGE_HEIGHT, PAGE_WIDTH, TIMEZONE } from "./navigate_config";
import { logBrowserConsole } from "@vease_utils/browser_console";
import { turnOffDotsInBrowser } from "./feature_dots";

async function newBrowserPage(
  browser: Browser,
  storageState?: BrowserContextOptions["storageState"],
): Promise<Page> {
  const context = await browser.newContext({
    viewport: { width: PAGE_WIDTH, height: PAGE_HEIGHT },
    locale: LOCALE,
    timezoneId: TIMEZONE,
    permissions: ["clipboard-read", "clipboard-write"],
    storageState,
  });
  context.on("page", (newPage) => {
    consola.info("NEW PAGE CREATED:", newPage.url());
    newPage.on("close", () => {
      consola.info("PAGE CLOSED:", newPage.url());
    });
  });
  await turnOffDotsInBrowser(context);
  const page = await context.newPage();
  page.on("console", (msg) => {
    logBrowserConsole(msg.type(), msg.text(), "Browser console: ");
  });
  return page;
}

export { newBrowserPage };
