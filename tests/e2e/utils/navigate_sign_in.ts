// Vease launches its microservices only for a signed in user with a verified email, in every mode: tests
// Authenticate with a real account read from the environment (never written in the repository). Locally:
// GEODE_USER_EMAIL=<email> GEODE_USER_PASSWORD=<password> npm run test:e2e:browser -w Vease/Vease
// Only the untraced setup projects (sign_in_setup.ts) and desktop env launch read these credentials

// Third party imports
import type { Page } from "@playwright/test";

// Local imports
import { MILLISECONDS } from "./navigate_config";

// Constants
const SECONDS_BEFORE_SIGN_IN = 2;
const TERMS_NOT_ACCEPTED_MESSAGE =
  "Terms of use not accepted: accept the version in force once with the e2e user";

interface UserCredentials {
  email: string;
  password: string;
}

function getUserCredentials(): UserCredentials {
  const email = process.env.GEODE_USER_EMAIL ?? "";
  const password = process.env.GEODE_USER_PASSWORD ?? "";
  if (email === "" || password === "") {
    throw new Error(
      "The e2e tests sign in to Vease: set GEODE_USER_EMAIL and GEODE_USER_PASSWORD to a verified Vease account",
    );
  }
  return { email, password };
}

// Fails before a setup starts the app, rather than once it waits on the sign-in form
function assertUserCredentials(): void {
  getUserCredentials();
}

async function fillAndSubmitSignIn(page: Page): Promise<void> {
  const { email, password } = getUserCredentials();
  await page.getByTestId("eMailInput").getByRole("textbox").fill(email);
  await page.getByTestId("passwordInput").getByRole("textbox").fill(password);
  await page.waitForTimeout(SECONDS_BEFORE_SIGN_IN * MILLISECONDS);
  await page.getByTestId("signInButton").click();
}

export {
  TERMS_NOT_ACCEPTED_MESSAGE,
  assertUserCredentials,
  fillAndSubmitSignIn,
  getUserCredentials,
};
