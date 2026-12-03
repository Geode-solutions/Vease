// Vease launches its microservices only for a signed in user with a verified email, in every mode: the tests sign in
// With a real account, read from the environment (never written in the repository). Locally, from the workspace root:
// GEODE_USER_EMAIL=<email> GEODE_USER_PASSWORD=<password> npm run test:e2e:browser -w Vease/Vease

// Third party imports
import { type Page, errors, expect } from "@playwright/test";
import { consola } from "consola";

// Local imports
import { MILLISECONDS } from "./navigate_config";

// Constants
const SECONDS_BEFORE_SIGN_IN = 2;
const SECONDS_SIGN_IN_TIMEOUT = 15;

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

async function signIn(page: Page): Promise<void> {
  const { email, password } = getUserCredentials();
  const eMailInput = page.getByTestId("eMailInput").getByRole("textbox");
  const passwordInput = page.getByTestId("passwordInput").getByRole("textbox");
  await eMailInput.fill(email);
  await passwordInput.fill(password);

  await page.waitForTimeout(SECONDS_BEFORE_SIGN_IN * MILLISECONDS);
  const signInButton = page.getByTestId("signInButton");
  await signInButton.click();
  // The form gives way to the account card once the user is signed in and verified
  await expect(
    page.getByTestId("eMailInput"),
    "Sign in failed: check GEODE_USER_EMAIL and GEODE_USER_PASSWORD",
  ).toBeHidden({ timeout: SECONDS_SIGN_IN_TIMEOUT * MILLISECONDS });
  consola.info("Signed in");
}

// Signs in, unless the app restores the session by itself: the desktop app saves the credentials of the first
// Sign in in its userData folder (one per worker), its next launches sign in with them and never show the form.
// The Import button is shown, disabled, from the first render: it only gets enabled once the microservices
// Connect, which needs a signed in user. While the session is restored, neither the form nor it shows.
async function signInUnlessSignedIn(page: Page, timeout: number): Promise<void> {
  const loginForm = page.getByTestId("eMailInput");
  const loadedApp = page.locator('[data-testid="layoutImportButton"]:enabled');
  try {
    await loginForm.or(loadedApp).first().waitFor({ state: "visible", timeout });
  } catch (error) {
    if (!(error instanceof errors.TimeoutError)) {
      throw error;
    }
    throw new Error(
      `Neither the login form nor the loaded app showed within ${timeout / MILLISECONDS} seconds`,
      { cause: error },
    );
  }
  if (await loginForm.isVisible()) {
    await signIn(page);
    return;
  }
  consola.info("Already signed in");
}

export { getUserCredentials, signIn, signInUnlessSignedIn };
