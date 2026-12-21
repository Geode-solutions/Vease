// The Cloud-API calls of the e2e tests that sign in through it, outside the browser

// Third party imports
import cloud_api_schemas, {
  type AuthCustomTokenResponse,
  type AuthLoginResponse,
} from "@geode/cloud-api/cloud_api_typed_schemas.js";
import type { Page } from "@playwright/test";

// Local imports
import { apiStoreBaseUrl } from "@vease_tests/utils/pinia";
import { isRecord } from "@vease_electron/desktop_auth_session";

// Constants
const HTTP_OK = 200;

interface CloudApiRequest {
  body?: Record<string, string>;
  idToken?: string;
}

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

export { fetchCustomToken };
