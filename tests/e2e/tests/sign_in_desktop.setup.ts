// Runs in the sign-in-desktop setup project of playwright.config.ts, which the desktop project depends on

// Third party imports
import { test } from "@playwright/test";

// Local imports
import { signInDesktopAndSaveSession } from "@vease_tests/utils/sign_in_setup";

test("sign in", async () => {
  await signInDesktopAndSaveSession();
});
