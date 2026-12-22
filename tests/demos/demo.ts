// A demo: prepare() runs before the recording, play() is filmed, then the zooms are applied. Each demo is filmed in the
// Light and dark themes (one Playwright project each), for the app to show the video of its own theme
import fs from "node:fs";
import path from "node:path";

import type { Page } from "@playwright/test";

import { DemoCamera } from "./camera";
import { Hand } from "./hand";
import { test as appTest } from "@vease_tests/utils/fixtures";
import { montage } from "./montage";
import { waitForActionSettled } from "#ogw_e2e/wait_for_action_settled.js";

// Twice the size of the final video, see MAX_ZOOM in camera.ts
const VIEWPORT = { width: 1920, height: 1080 };
const OUTPUT = path.resolve(import.meta.dirname, "../../demo-results");

type DemoTheme = "light" | "dark";

interface DemoTools {
  window: Page;
  camera: DemoCamera;
  hand: Hand;
}

interface DemoSteps {
  prepare?: (window: Page) => Promise<void>;
  play: (tools: DemoTools) => Promise<void>;
}

const test = appTest.extend<object, { theme: DemoTheme }>({
  theme: ["light", { option: true, scope: "worker" }],

  // A demo is not compared with a reference screenshot
  // oxlint-disable-next-line no-empty-pattern
  autoScreenshot: async ({}, use): Promise<void> => {
    await use(undefined);
  },
});

// From the root element of the app
const STORES_PATH = ["__vue_app__", "config", "globalProperties", "$pinia", "_s"];

// Vease starts in its light theme
async function applyTheme(window: Page, theme: DemoTheme): Promise<void> {
  if (theme === "dark") {
    await window.getByTestId("colorThemeToggle").click();
    await waitForActionSettled(window);
  }
}

// The machine films slower than a user goes: the mouse would stay long enough on a button to open its card
async function keepCardsClosed(window: Page): Promise<void> {
  await window.evaluate((keys) => {
    let current: unknown = document.querySelector("#__nuxt");
    for (const key of keys) {
      if (typeof current === "object" && current !== null) {
        current = Reflect.get(current, key);
      }
    }
    if (!(current instanceof Map)) {
      throw new TypeError("The stores of the app are not found on the page");
    }
    Reflect.set(current.get("features"), "open", () => undefined);
  }, STORES_PATH);
}

function demo(featureId: string, { prepare, play }: DemoSteps): void {
  // Each demo starts from its own app
  test.use({ suiteId: featureId });

  test(featureId, async ({ window, theme }) => {
    fs.mkdirSync(OUTPUT, { recursive: true });
    const name = `${featureId}.${theme}`;
    const raw = path.join(OUTPUT, `${name}.raw.webm`);
    await window.setViewportSize(VIEWPORT);
    await keepCardsClosed(window);
    await applyTheme(window, theme);
    await prepare?.(window);

    const camera = new DemoCamera(window);
    const hand = new Hand(window, camera);
    await hand.rest();
    await window.screencast.showActions({
      cursor: "pointer",
      style: { highlight: "display: none", title: "display: none" },
    });
    await window.screencast.start({ path: raw, size: VIEWPORT, fps: 25, quality: 100 });
    camera.start();
    await play({ window, camera, hand });
    await window.screencast.stop();

    fs.writeFileSync(
      path.join(OUTPUT, `${name}.edit.json`),
      JSON.stringify({ shots: camera.shots, timelapses: camera.timelapses }, undefined, 2),
    );
    montage(raw, path.join(OUTPUT, `${name}.webm`), camera);
  });
}

export { demo };
export type { DemoTheme, DemoTools };
