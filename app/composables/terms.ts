// Third party imports
import type { User } from "firebase/auth";
import { consola } from "consola";

// Local imports
import { authorizationHeaders } from "@ogw_front/utils/auth_headers";
import cloud_api_schemas from "@geode/cloud-api/cloud_api_typed_schemas.js";
import { fetchSchema } from "@ogw_shared/utils/fetch_schema";
import { getPlatform } from "@vease/utils/platform";
import { useAuth } from "@vease/composables/auth";

type TermsStatus = "checking" | "required" | "accepted" | "error";
type CloudApiSchema = Parameters<typeof fetchSchema>[0]["schema"];

interface TermsState {
  termsStatus: Ref<TermsStatus>;
  termsVersion: Ref<string | undefined>;
  termsText: Ref<string | undefined>;
  isAccepting: Ref<boolean>;
}

interface UseTermsReturn extends TermsState {
  checkTerms: () => Promise<void>;
  acceptTerms: () => Promise<void>;
  resetTerms: () => void;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

interface TermsText {
  version: string;
  text: string;
}

// Bypasses APIStore: the terms screen shows the errors, not the global notification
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
  const { version, text } = response;
  if (typeof version !== "string" || typeof text !== "string") {
    throw new TypeError("Invalid terms of use text");
  }
  return { version, text };
}

// Shared: the auth screen and the launcher read the same answer
function useTermsState(): TermsState {
  return {
    termsStatus: useState<TermsStatus>("terms_status", () => "checking"),
    termsVersion: useState<string | undefined>("terms_version", () => undefined),
    termsText: useState<string | undefined>("terms_text", () => undefined),
    isAccepting: useState("terms_accepting", () => false),
  };
}

// Whether the signed in user accepted the terms of use in force, and the text to accept otherwise
function useTerms(): UseTermsReturn {
  const { user } = useAuth();
  const { VERSION } = useRuntimeConfig().public;
  const schemas = cloud_api_schemas.cloud_api.terms;
  const state = useTermsState();
  const { termsStatus, termsVersion, termsText, isAccepting } = state;

  async function checkTerms(): Promise<void> {
    termsStatus.value = "checking";
    try {
      const status = await requestTerms(user.value, schemas.status);
      if (!isRecord(status)) {
        throw new TypeError("Invalid terms of use status");
      }
      if (status.accepted === true) {
        termsStatus.value = "accepted";
        return;
      }
      ({ version: termsVersion.value, text: termsText.value } = await fetchTermsText(user.value));
      termsStatus.value = "required";
    } catch (error) {
      consola.error("[Terms] Failed to check the terms of use:", error);
      termsStatus.value = "error";
    }
  }

  async function acceptTerms(): Promise<void> {
    const version = termsVersion.value;
    if (version === undefined || isAccepting.value) {
      return;
    }
    isAccepting.value = true;
    try {
      const params = { version, appVersion: VERSION, platform: getPlatform() };
      await requestTerms(user.value, schemas.accept, params);
      termsStatus.value = "accepted";
    } catch (error) {
      // The terms may have changed since they were shown: show the ones in force
      consola.error("[Terms] Failed to accept the terms of use:", error);
      await checkTerms();
    } finally {
      isAccepting.value = false;
    }
  }

  function resetTerms(): void {
    termsStatus.value = "checking";
    termsVersion.value = undefined;
    termsText.value = undefined;
  }

  return { ...state, checkTerms, acceptTerms, resetTerms };
}

export { useTerms };
