// A demo: prepare() runs before the recording, play() is filmed, then the zooms are applied. Each demo is filmed in each
// Language and theme (one Playwright project each), for the app to show the video of its own
import fs from "node:fs";
import path from "node:path";

import { type Page, expect } from "@playwright/test";

import type { DemoLanguage, DemoTheme } from "./demo_files";
import { DemoCamera } from "./camera";
import { Hand } from "./hand";
import { test as appTest } from "@vease_tests/utils/fixtures";
import { browserNeedsSession } from "@vease_tests/utils/navigate_session";
import { montage } from "./montage";
import { waitForActionSettled } from "#ogw_e2e/wait_for_action_settled.js";

// Twice the size of the final video, see MAX_ZOOM in camera.ts
const VIEWPORT = { width: 1920, height: 1080 };
const OUTPUT = path.resolve(import.meta.dirname, "../../demo-results");

interface DemoTools {
  window: Page;
  language: DemoLanguage;
  camera: DemoCamera;
  hand: Hand;
}

interface DemoSteps {
  // The feature is only shown to a signed in user
  signedIn?: boolean;
  prepare?: (window: Page) => Promise<void>;
  play: (tools: DemoTools) => Promise<void>;
}

const test = appTest.extend<object, { language: DemoLanguage; theme: DemoTheme }>({
  language: ["en", { option: true, scope: "worker" }],

  theme: ["light", { option: true, scope: "worker" }],

  // A demo is not compared with a reference screenshot
  // oxlint-disable-next-line no-empty-pattern
  autoScreenshot: async ({}, use): Promise<void> => {
    await use(undefined);
  },
});

// Playwright pauses after each move of the mouse to show it, half a second by default: an image of the video is enough
const ACTION_MS = 40;

// Vease starts in its light theme
async function applyTheme(window: Page, theme: DemoTheme): Promise<void> {
  if (theme === "dark") {
    await window.getByTestId("colorThemeToggle").click();
    await waitForActionSettled(window);
  }
}

// In the view, under the menu of the preferences, wider in French
const BELOW_MENU = { x: 1550, y: 400 };

// Vease starts in English
async function applyLanguage(window: Page, language: DemoLanguage): Promise<void> {
  if (language !== "en") {
    await window.getByTestId("preferencesButton").click();
    await window.getByTestId("languagePreference").locator(`input[value="${language}"]`).click();
    await expect(window.locator("html")).toHaveAttribute("lang", language);
    await window.mouse.click(BELOW_MENU.x, BELOW_MENU.y);
    await expect(window.getByTestId("preferences")).toBeHidden();
    await waitForActionSettled(window);
  }
}

// The machine films slower than a user goes: the mouse would stay long enough on a button to open its card
async function hideCards(window: Page): Promise<void> {
  await window.addStyleTag({ content: "[data-feature-card] { display: none !important; }" });
}

// Without a session, the video would show the sign-in message instead of the feature
function expectSession(featureId: string): void {
  if (!browserNeedsSession()) {
    throw new Error(
      `${featureId} needs a signed in user: build and record with CI=1, see README.md`,
    );
  }
}

function demo(featureId: string, { signedIn = false, prepare, play }: DemoSteps): void {
  // Each demo starts from its own app
  test.use({ suiteId: featureId });

  test(featureId, async ({ window, language, theme }) => {
    if (signedIn) {
      expectSession(featureId);
    }
    fs.mkdirSync(OUTPUT, { recursive: true });
    const name = `${featureId}.${language}.${theme}`;
    const raw = path.join(OUTPUT, `${name}.raw.webm`);
    await window.setViewportSize(VIEWPORT);
    await hideCards(window);
    await applyLanguage(window, language);
    await applyTheme(window, theme);
    await prepare?.(window);

    const camera = new DemoCamera(window);
    const hand = new Hand(window, camera);
    await hand.rest();
    await window.screencast.showActions({
      cursor: "pointer",
      duration: ACTION_MS,
      style: { highlight: "display: none", title: "display: none" },
    });
    await window.screencast.start({ path: raw, size: VIEWPORT, fps: 25, quality: 100 });
    camera.start();
    await play({ window, language, camera, hand });
    await window.screencast.stop();

    fs.writeFileSync(
      path.join(OUTPUT, `${name}.edit.json`),
      JSON.stringify({ shots: camera.shots, timelapses: camera.timelapses }, undefined, 2),
    );
    montage(raw, path.join(OUTPUT, `${name}.webm`), camera);
  });
}

export { VIEWPORT, demo, test };
export type { DemoSteps, DemoTools };
