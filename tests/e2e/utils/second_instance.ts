// Third party imports
import type { Page } from "@playwright/test";

// Local imports
import { runDesktopBuild } from "./navigate_desktop";

// A user opening Vease twice: a second desktop app, or a second browser tab on the same app

let closeSecondApp: (() => Promise<void>) | undefined = undefined;
let secondWindow: Page | undefined = undefined;

// Desktop: both instances share the same config folder (the worker one, set in process.env by the fixture)
async function openSecondApp(mode: string, window: Page): Promise<Page> {
  if (mode === "DESKTOP") {
    const { electronApp, firstWindow } = await runDesktopBuild();
    closeSecondApp = async (): Promise<void> => {
      await electronApp.close();
    };
    secondWindow = firstWindow;
    return firstWindow;
  }
  const page = await window.context().newPage();
  await page.goto(window.url());
  closeSecondApp = async (): Promise<void> => {
    await page.close();
  };
  secondWindow = page;
  return page;
}

async function closeSecond(): Promise<void> {
  await closeSecondApp?.();
  closeSecondApp = undefined;
  secondWindow = undefined;
}

function getSecondWindow(): Page {
  if (!secondWindow) {
    throw new Error("Second instance is not running");
  }
  return secondWindow;
}

export { closeSecond, getSecondWindow, openSecondApp };
