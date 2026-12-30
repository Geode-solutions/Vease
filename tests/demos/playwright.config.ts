// Records the demo videos of the features: apart from the e2e tests, never run with them
import os from "node:os";

import { defineConfig, devices } from "@playwright/test";

import { type DemoLanguage, type DemoTheme, THEMES } from "./demo_files";
import { LANGUAGE_CODES } from "@geode/opengeodeweb-front/shared/languages.js";
import { browserNeedsSession } from "@vease_tests/utils/navigate_session";

const DEMO_TIMEOUT_MS = 240_000;
// The waits for the 3D view are cut from the videos: recording several demos at once does not show. Each app takes
// About 2 cores and 1.5 GB
const CORES_PER_DEMO = 2;
const MAX_WORKERS = 6;
const workers = Math.min(MAX_WORKERS, Math.ceil(os.availableParallelism() / CORES_PER_DEMO));

// With $CI, the build requires the login: the demos open the session saved by the sign-in of the e2e tests
const signInProjects = [
  {
    name: "sign-in-browser",
    testDir: "../e2e/tests",
    testMatch: "sign_in_browser.setup.ts",
    // Never record the sign-in, see ../e2e/utils/navigate_session.ts
    use: { trace: "off", video: "off", screenshot: "off" } as const,
  },
].filter(() => browserNeedsSession());

// oxlint-disable-next-line import/no-default-export
export default defineConfig<object, { mode: string; language: DemoLanguage; theme: DemoTheme }>({
  testDir: ".",
  testMatch: "**/*.demo.ts",
  globalSetup: "../e2e/global_setup.ts",
  outputDir: "../../demo-results/playwright",
  workers: process.env.CI === undefined ? workers : 1,
  timeout: DEMO_TIMEOUT_MS,
  // The first apps start all together on a cold machine: opening the project can take too long
  retries: 1,
  reporter: "list",
  use: { ...devices["Desktop Chrome"], mode: "BROWSER", channel: "chromium" },
  projects: [
    ...signInProjects,
    {
      name: "model",
      testMatch: "model.setup.ts",
      dependencies: signInProjects.map(({ name }) => name),
    },
    ...LANGUAGE_CODES.flatMap((language) =>
      THEMES.map((theme) => ({
        name: `${language}-${theme}`,
        dependencies: ["model"],
        use: { language, theme },
      })),
    ),
  ],
});
