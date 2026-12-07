// Runs in the sign-in-cloud setup project of playwright.config.ts, which the cloud project depends on

// Third party imports
import { test } from "@playwright/test";

// Local imports
import { signInAndSaveSession } from "@vease_tests/utils/sign_in_setup";

test("sign in", async ({ browser }) => {
  await signInAndSaveSession(browser);
});
