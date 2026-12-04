// Runs in the sign-in-browser setup project of playwright.config.ts, which browser projects depend on

// Third party imports
import { test } from "@playwright/test";

// Local imports
import { signInBrowserAndSaveSession } from "@vease_tests/utils/sign_in_setup";

test("sign in", async ({ browser }) => {
  await signInBrowserAndSaveSession(browser);
});
