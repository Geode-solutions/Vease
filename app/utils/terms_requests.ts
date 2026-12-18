// Third party imports
import type { User } from "firebase/auth";

// Local imports
import { authorizationHeaders } from "@ogw_front/utils/auth_headers";
import cloud_api_schemas from "@geode/cloud-api/cloud_api_typed_schemas.js";
import { fetchSchema } from "@ogw_shared/utils/fetch_schema";
import { isRecord } from "@vease/utils/is_record";

type CloudApiSchema = Parameters<typeof fetchSchema>[0]["schema"];

interface TermsText {
  version: string;
  text: string;
  // The day the version was published, YYYY-MM-DD
  date: string;
}

interface TermsAcceptance {
  isAccepted: boolean;
  // The version in force, none when no terms of use are
  version?: string;
  // The last version the user accepted, and when (ISO 8601)
  acceptedVersion?: string;
  acceptedAt?: string;
}

function optionalString(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

// Bypasses APIStore: the terms components show the errors, not the global notification
async function requestTerms(
  user: User | null | undefined,
  schema: CloudApiSchema,
  params?: unknown,
): Promise<unknown> {
  if (!user) {
    throw new Error("User not authenticated");
  }
  const { CLOUD_API_URL } = useRuntimeConfig().public;
  const headers = authorizationHeaders(await user.getIdToken());
  return fetchSchema({ schema, params, baseURL: CLOUD_API_URL, headers });
}

async function fetchTermsText(user: User | null | undefined): Promise<TermsText> {
  const response = await requestTerms(user, cloud_api_schemas.cloud_api.terms.text);
  if (!isRecord(response)) {
    throw new TypeError("Invalid terms of use text");
  }
  const { version, text, date } = response;
  if (typeof version !== "string" || typeof text !== "string" || typeof date !== "string") {
    throw new TypeError("Invalid terms of use text");
  }
  return { version, text, date };
}

async function fetchTermsAcceptance(user: User | null | undefined): Promise<TermsAcceptance> {
  const status = await requestTerms(user, cloud_api_schemas.cloud_api.terms.status);
  if (!isRecord(status)) {
    throw new TypeError("Invalid terms of use status");
  }
  return {
    isAccepted: status.accepted === true,
    version: optionalString(status.version),
    acceptedVersion: optionalString(status.acceptedVersion),
    acceptedAt: optionalString(status.acceptedAt),
  };
}

export { fetchTermsAcceptance, fetchTermsText, requestTerms };
export type { TermsAcceptance, TermsText };
