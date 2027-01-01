// The Cloud-API calls of the e2e tests that sign in through it, outside the browser

// Third party imports
import cloud_api_schemas, {
  type AuthCustomTokenResponse,
  type AuthLoginResponse,
  type ProjectsListResponse,
} from "@geode/cloud-api/cloud_api_typed_schemas.js";
import type { Page } from "@playwright/test";

// Local imports
import { apiStoreBaseUrl } from "@vease_tests/utils/pinia";
import { getUserCredentials } from "@vease_tests/utils/navigate_sign_in";
import { isRecord } from "@vease_electron/desktop_auth_session";

// Constants
const HTTP_OK = 200;

interface CloudApiRoute {
  $id: string;
  methods: string[];
}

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
async function cloudApiRequest(
  baseUrl: string,
  schema: CloudApiRoute,
  { body, idToken }: CloudApiRequest,
): Promise<unknown> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (idToken !== undefined) {
    headers.Authorization = `Bearer ${idToken}`;
  }
  const isGet = schema.methods.includes("GET");
  const response = await fetch(cloudApiUrl(baseUrl, schema), {
    method: isGet ? "GET" : "POST",
    headers,
    // A GET takes none
    ...(!isGet && { body: JSON.stringify(body ?? {}) }),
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

async function fetchIdToken(apiBaseUrl: string, email: string, password: string): Promise<string> {
  const login = await cloudApiRequest(apiBaseUrl, cloud_api_schemas.cloud_api.auth.login, {
    body: { email, password },
  });
  if (!isLoginResponse(login)) {
    throw new Error("The Cloud-API login answered without an ID token");
  }
  return login.idToken;
}

async function fetchCustomToken(window: Page, email: string, password: string): Promise<string> {
  // The Cloud-API of the branch, as global_setup.ts gave it to the app
  const apiBaseUrl = await apiStoreBaseUrl(window);
  const idToken = await fetchIdToken(apiBaseUrl, email, password);
  const custom = await cloudApiRequest(apiBaseUrl, cloud_api_schemas.cloud_api.auth.custom_token, {
    idToken,
  });
  if (!isCustomTokenResponse(custom)) {
    throw new Error("The Cloud-API answered without a custom token");
  }
  return custom.customToken;
}

function isProjectsListResponse(value: unknown): value is ProjectsListResponse {
  return isRecord(value) && Array.isArray(value.projects);
}

/* Deletes the cloud projects the account owns under this name, if any. Without the app: it can be
   broken, or closed, when a test cleans up */
async function deleteCloudProjects(apiBaseUrl: string, name: string): Promise<void> {
  const { email, password } = getUserCredentials();
  const idToken = await fetchIdToken(apiBaseUrl, email, password);
  const { list, delete: remove } = cloud_api_schemas.cloud_api.projects;
  const listed = await cloudApiRequest(apiBaseUrl, list, { idToken });
  if (!isProjectsListResponse(listed)) {
    throw new Error("The Cloud-API answered without a list of projects");
  }
  const leftovers = listed.projects.filter(
    (project) => project.via === "owner" && project.name === name,
  );
  await Promise.all(
    leftovers.map(async ({ id }) => {
      await cloudApiRequest(apiBaseUrl, remove, { idToken, body: { projectId: id } });
    }),
  );
}

export { deleteCloudProjects, fetchCustomToken };
