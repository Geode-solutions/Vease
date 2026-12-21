// The demo signs its tab in through the controller: it trades the account for a Firebase custom token at the
// Cloud-API of the branch (global_setup.ts), then hands the token to the tab, which signs in with it

// Third party imports
import { expect } from "@playwright/test";

// Local imports
import { appStoreBaseUrl, hostStoreIds } from "@vease_tests/utils/pinia";
import {
  backToViewerWhenLoginRequired,
  logOutWhenLoginRequired,
} from "@vease_tests/utils/login_gate";
import { controllerUrl, expectOk } from "@vease_tests/utils/controller_api";
import { fetchCustomToken } from "@vease_tests/utils/cloud_api";
import { getUserCredentials } from "@vease_tests/utils/navigate_sign_in";
import { test } from "@vease_tests/utils/fixtures";

// Constants
const HTTP_OK = 200;
const SUBSCRIBE_TIMEOUT = 30_000;
const POLL_FAST = 500;
const POLL_MEDIUM = 1000;
const POLL_SLOW = 2000;
const SUBSCRIBE_POLL_INTERVALS = [POLL_FAST, POLL_MEDIUM, POLL_SLOW];

test.use({ suiteId: import.meta.url });

// The requests of this test carry the password and the tokens: a trace would keep them in its network log,
// And CI uploads the traces with the Playwright report of this public repo
test.use({ trace: "off" });

// The cloud project drives the deployed app, which has no auth/login controller route before its release.
// Remove this skip once the deployed app ships api/controller/auth/login
test.skip(({ mode }) => mode === "CLOUD", "The deployed app has no controller login route yet");

test.skip(
  ({ mode }) => mode === "DESKTOP",
  "Logging out deletes the saved desktop credentials of the worker",
);

test("controller signs the tab in with a custom token", async ({ window }) => {
  const { email, password } = getUserCredentials();
  const baseUrl = await appStoreBaseUrl(window);

  await expect(hostStoreIds(window)).resolves.toContain("app");

  // A 503 means the browser has not subscribed to the command stream yet
  await expect
    .poll(
      async () => {
        const response = await window.request.get(controllerUrl(baseUrl, "data/list"));
        return response.status();
      },
      { timeout: SUBSCRIBE_TIMEOUT, intervals: SUBSCRIBE_POLL_INTERVALS },
    )
    .toBe(HTTP_OK);

  await logOutWhenLoginRequired(window);

  const customToken = await fetchCustomToken(window, email, password);

  // The custom token goes in the body, which Playwright leaves out of its errors
  const login = await expectOk<{ email: string }>(
    await window.request.post(controllerUrl(baseUrl, "auth/login"), {
      data: { custom_token: customToken },
    }),
  );

  // Firebase may store the email in another case than the environment gives it
  expect(login.response.email.toLowerCase()).toBe(email.toLowerCase());
  // The app is shown, and the login form is not
  await expect(window.getByTestId("launcherScroll")).toBeHidden();
  await expect(window.getByTestId("eMailInput")).toBeHidden();

  await backToViewerWhenLoginRequired(window);

  await expect(window.getByTestId("layoutImportButton")).toBeVisible();
});
