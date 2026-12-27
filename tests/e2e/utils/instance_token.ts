// The instance token of the cloud app a page runs, for the requests the tests send its app server themselves

// Third party imports
import type { Page, Response } from "@playwright/test";
import cloud_api_schemas from "@geode/cloud-api/cloud_api_typed_schemas.js";

// Local imports
import { isRecord } from "@vease_electron/desktop_auth_session";

const instanceTokens = new WeakMap<Page, string>();

function isCloudRunResponse(response: Response): boolean {
  return (
    response.request().method() === "POST" &&
    new URL(response.url()).pathname.endsWith(`/${cloud_api_schemas.cloud_api.cloud.run.$id}`)
  );
}

// Keeps the token of the instance the Cloud-API started for the page
async function saveInstanceToken(page: Page, cloudRunResponse: Response): Promise<void> {
  const answer: unknown = await cloudRunResponse.json().catch(() => undefined);
  if (!isRecord(answer) || typeof answer.token !== "string") {
    throw new Error(
      `The Cloud-API answered ${cloudRunResponse.status()} without an instance token`,
    );
  }
  instanceTokens.set(page, answer.token);
}

// Only a cloud app has a token: the app servers of the other modes require none
function instanceHeaders(page: Page): Record<string, string> {
  const token = instanceTokens.get(page);
  if (token === undefined) {
    return {};
  }
  return { Authorization: `Bearer ${token}` };
}

export { instanceHeaders, isCloudRunResponse, saveInstanceToken };
