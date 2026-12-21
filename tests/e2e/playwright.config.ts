// Node imports

// Third party imports
import { defineConfig, devices } from "@playwright/test";
import { isWindows } from "std-env";

const MILLISECONDS = 1000;
const CLOUD_TIMEOUT = 120;
const LINUX_TIMEOUT_BROWSER = 60;
const LINUX_TIMEOUT_DESKTOP = 50;
const WINDOWS_TIMEOUT_BROWSER = 80;
const WINDOWS_TIMEOUT_DESKTOP = 180;
const CI_RETRIES = 1;
const CI_WORKERS = 3;
// Only counts tests that still fail after their retry, so flaky tests don't stop the run
const CI_MAX_FAILURES = 1;

const isCI = process.env.CI !== undefined && process.env.CI !== "";

if (isCI) {
  // Reaches the spawned Nitro server through process.env: the app logs plain text instead of styled consola output
  process.env.NUXT_PUBLIC_PLAIN_LOGS = "true";
}
// A browser build only requires the login on CI (see requireLogin in nuxt.config.ts): locally it is not signed in
const SIGN_IN_BROWSER = ["sign-in-browser"];
const browserDependencies = isCI ? SIGN_IN_BROWSER : [];
const retries = isCI ? CI_RETRIES : 0;
const workers = isCI ? CI_WORKERS : undefined;
const maxFailures = isCI ? CI_MAX_FAILURES : undefined;
const testMatch = "tests/e2e/tests/**/*.test.ts";
// Never record the sign-in, see utils/navigate_session.ts
const untraced = { trace: "off", video: "off", screenshot: "off" } as const;
const LINUX_MAX_DIFF_PIXEL_RATIO = 0.02;
// Baselines are generated on Linux, Windows text rendering (DirectWrite vs FreeType) adds ~2% diff
const WINDOWS_MAX_DIFF_PIXEL_RATIO = 0.025;
const maxDiffPixelRatio = isWindows ? WINDOWS_MAX_DIFF_PIXEL_RATIO : LINUX_MAX_DIFF_PIXEL_RATIO;
const threshold = 0.3;
// The screenshot tool captures the tab with getDisplayMedia: chromium-headless-shell does not support it, so Chrome projects run the full Chromium (new headless) and accept the capture without the picker dialog
const CHROMIUM_CHANNEL = "chromium";
const AUTO_ACCEPT_TAB_CAPTURE = "--auto-accept-this-tab-capture";

const TIMEOUTS = {
  browser: (isWindows ? WINDOWS_TIMEOUT_BROWSER : LINUX_TIMEOUT_BROWSER) * MILLISECONDS,
  cloud: CLOUD_TIMEOUT * MILLISECONDS,
  desktop: (isWindows ? WINDOWS_TIMEOUT_DESKTOP : LINUX_TIMEOUT_DESKTOP) * MILLISECONDS,
};

const CLOUD_SECONDS_SCREENSHOT_TIMEOUT = 10;
const CLOUD_SCREENSHOT_TIMEOUT = CLOUD_SECONDS_SCREENSHOT_TIMEOUT * MILLISECONDS;

const defaultExpect = {
  toHaveScreenshot: {
    maxDiffPixelRatio,
    threshold,
    // Screenshots/<test file path>/<test name>.png, named by the autoScreenshot fixture (utils/fixtures.ts)
    pathTemplate: "./tests/screenshots/{arg}{ext}",
  },
};

const cloudExpect = {
  ...defaultExpect,
  toHaveScreenshot: {
    ...defaultExpect.toHaveScreenshot,
    timeout: CLOUD_SCREENSHOT_TIMEOUT,
  },
};

// oxlint-disable-next-line import/no-default-export
export default defineConfig<{ mode: string }>({
  expect: defaultExpect,
  // Points the app at the Cloud-API of the branch before any app server starts
  globalSetup: "./global_setup.ts",
  testDir: "./tests",
  fullyParallel: true,
  workers,
  forbidOnly: Boolean(process.env.CI),
  maxFailures,
  reporter: "html",
  use: {
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
    video: "retain-on-failure",
  },

  projects: [
    // Signs in once, untraced, and saves the session the cloud and browser tests restore (utils/navigate_session.ts)
    {
      name: "sign-in-cloud",
      testMatch: "tests/e2e/tests/sign_in.setup.ts",
      timeout: TIMEOUTS.cloud,
      retries,
      use: {
        ...devices["Desktop Chrome"],
        ...untraced,
        channel: CHROMIUM_CHANNEL,
      },
    },
    {
      name: "sign-in-browser",
      testMatch: "tests/e2e/tests/sign_in_browser.setup.ts",
      timeout: TIMEOUTS.browser,
      retries,
      use: {
        ...devices["Desktop Chrome"],
        ...untraced,
        channel: CHROMIUM_CHANNEL,
      },
    },
    {
      name: "sign-in-desktop",
      testMatch: "tests/e2e/tests/sign_in_desktop.setup.ts",
      timeout: TIMEOUTS.desktop,
      retries,
      use: {
        mode: "DESKTOP",
        ...untraced,
      },
    },
    {
      name: "browser-chrome",
      testMatch,
      dependencies: browserDependencies,
      timeout: TIMEOUTS.browser,
      retries,
      use: {
        ...devices["Desktop Chrome"],
        mode: "BROWSER",
        channel: CHROMIUM_CHANNEL,
        launchOptions: { args: [AUTO_ACCEPT_TAB_CAPTURE] },
      },
    },
    {
      name: "browser-firefox",
      testMatch,
      dependencies: browserDependencies,
      timeout: TIMEOUTS.browser,
      retries,
      use: {
        ...devices["Desktop Firefox"],
        mode: "BROWSER",
      },
    },
    {
      name: "cloud",
      testMatch,
      dependencies: ["sign-in-cloud"],
      timeout: TIMEOUTS.cloud,
      retries,
      expect: cloudExpect,
      use: {
        ...devices["Desktop Chrome"],
        mode: "CLOUD",
        channel: CHROMIUM_CHANNEL,
        launchOptions: { args: [AUTO_ACCEPT_TAB_CAPTURE] },
      },
    },
    {
      name: "desktop",
      testMatch,
      dependencies: ["sign-in-desktop"],
      timeout: TIMEOUTS.desktop,
      retries,
      use: {
        mode: "DESKTOP",
      },
    },
  ],
});
