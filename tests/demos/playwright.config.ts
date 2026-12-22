// Records the demo videos of the features: apart from the e2e tests, never run with them
import { defineConfig, devices } from "@playwright/test";

import type { DemoTheme } from "./demo";

const DEMO_TIMEOUT_MS = 240_000;

// oxlint-disable-next-line import/no-default-export
export default defineConfig<object, { mode: string; theme: DemoTheme }>({
  testDir: ".",
  testMatch: "**/*.demo.ts",
  globalSetup: "../e2e/global_setup.ts",
  outputDir: "../../demo-results/playwright",
  // A video needs the whole machine: one app at a time
  workers: 1,
  timeout: DEMO_TIMEOUT_MS,
  reporter: "list",
  use: { ...devices["Desktop Chrome"], mode: "BROWSER", channel: "chromium" },
  projects: [
    { name: "light", use: { theme: "light" } },
    { name: "dark", use: { theme: "dark" } },
  ],
});
