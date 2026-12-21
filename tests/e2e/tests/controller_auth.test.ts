// The demo signs its tab in through the controller: it trades the account for a Firebase custom token at the
// Cloud-API of the branch (global_setup.ts), then hands the token to the tab, which signs in with it

// Third party imports
import { type Page, expect } from "@playwright/test";
import cloud_api_schemas, {
  type AuthCustomTokenResponse,
  type AuthLoginResponse,
} from "@geode/cloud-api/cloud_api_typed_schemas.js";

// Local imports
import { apiStoreBaseUrl, appStoreBaseUrl, hostStoreIds } from "@vease_tests/utils/pinia";
import { controllerUrl, expectOk } from "@vease_tests/utils/controller_api";
import { navigateToAccountPage, navigateToViewerPage } from "@vease_tests/utils/navigate";
import { browserNeedsSession } from "@vease_tests/utils/navigate_session";
import { getUserCredentials } from "@vease_tests/utils/navigate_sign_in";
import { isRecord } from "@vease_electron/desktop_auth_session";
import { test } from "@vease_tests/utils/fixtures";

// Constants
const HTTP_OK = 200;
const SUBSCRIBE_TIMEOUT = 30_000;
const POLL_FAST = 500;
const POLL_MEDIUM = 1000;
const POLL_SLOW = 2000;
const SUBSCRIBE_POLL_INTERVALS = [POLL_FAST, POLL_MEDIUM, POLL_SLOW];

interface CloudApiRequest {
  body?: Record<string, string>;
  idToken?: string;
}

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

// The url of a schema, joined to the base url as the api store of the app joins them
function cloudApiUrl(baseUrl: string, schema: { $id: string }): string {
  return `${baseUrl.replace(/\/$/u, "")}/${schema.$id}`;
}

// What an error body of the Cloud-API says, without the rest of the answer
async function errorDescription(response: Response): Promise<string> {
  const body: unknown = await response.json().catch(() => undefined);
  if (isRecord(body)) {
    const description = body.description ?? body.message;
    if (typeof description === "string") {
      return `: ${description}`;
    }
  }
  return "";
}

/* Node's fetch, not window.request: Playwright writes the request headers into its transport errors,
   and the Authorization header would then reach the public CI output. A failure shows the route, the
   status and the error description of the answer, never a token */
async function cloudApiPost(
  baseUrl: string,
  schema: { $id: string },
  { body, idToken }: CloudApiRequest,
): Promise<unknown> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (idToken !== undefined) {
    headers.Authorization = `Bearer ${idToken}`;
  }
  const response = await fetch(cloudApiUrl(baseUrl, schema), {
    method: "POST",
    headers,
    body: JSON.stringify(body ?? {}),
  });
  if (response.status !== HTTP_OK) {
    throw new Error(`${schema.$id} answered ${response.status}${await errorDescription(response)}`);
  }
  const answer: unknown = await response.json();
  return answer;
}

function isLoginResponse(value: unknown): value is AuthLoginResponse {
  return isRecord(value) && typeof value.idToken === "string";
}

function isCustomTokenResponse(value: unknown): value is AuthCustomTokenResponse {
  return isRecord(value) && typeof value.customToken === "string";
}

async function fetchCustomToken(window: Page, email: string, password: string): Promise<string> {
  // The Cloud-API of the branch, as global_setup.ts gave it to the app
  const apiBaseUrl = await apiStoreBaseUrl(window);

  const login = await cloudApiPost(apiBaseUrl, cloud_api_schemas.cloud_api.auth.login, {
    body: { email, password },
  });
  if (!isLoginResponse(login)) {
    throw new Error("The Cloud-API login answered without an ID token");
  }

  const custom = await cloudApiPost(apiBaseUrl, cloud_api_schemas.cloud_api.auth.custom_token, {
    idToken: login.idToken,
  });
  if (!isCustomTokenResponse(custom)) {
    throw new Error("The Cloud-API answered without a custom token");
  }
  return custom.customToken;
}

/* A browser build requires the login on CI only (requireLogin in nuxt.config.ts): there the tab is
   signed in as the CI user, so it logs out first, and the controller login is what shows the app
   again. The top bar stays out of the gate: launcherScroll (the launcher around the login form) is
   the gate's own marker */
async function logOutWhenLoginRequired(window: Page): Promise<void> {
  if (!browserNeedsSession()) {
    return;
  }
  await navigateToAccountPage(window);
  await window.getByRole("button", { name: "Logout" }).click();

  await expect(window.getByTestId("eMailInput")).toBeVisible();
  await expect(window.getByTestId("launcherScroll")).toBeVisible();
}

// Back on the viewer after a logout from the account page, which shows the email of the account
async function backToViewerWhenLoginRequired(window: Page): Promise<void> {
  if (!browserNeedsSession()) {
    return;
  }
  await navigateToViewerPage(window);
}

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
