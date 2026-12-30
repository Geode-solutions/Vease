// On a first launch every feature is new: its dot would be on every screenshot
import fs from "node:fs";
import path from "node:path";

import type { BrowserContext } from "@playwright/test";

const SETTING_KEY = "features";
const NO_DOTS = { dots: "off", viewed: {} };

async function turnOffDotsInBrowser(context: BrowserContext): Promise<void> {
  await context.addInitScript(
    ([key, value]) => {
      // A test that changes the setting keeps it when it reloads the page
      if (localStorage.getItem(key) === null) {
        localStorage.setItem(key, value);
      }
    },
    [`ogw-${SETTING_KEY}`, JSON.stringify(NO_DOTS)] as const,
  );
}

// Before the launch of the desktop app, which has no settings.json yet
function turnOffDotsOnDesktop(userDataPath: string): void {
  fs.mkdirSync(userDataPath, { recursive: true });
  fs.writeFileSync(
    path.join(userDataPath, "settings.json"),
    JSON.stringify({ [SETTING_KEY]: NO_DOTS }),
  );
}

export { turnOffDotsInBrowser, turnOffDotsOnDesktop };
