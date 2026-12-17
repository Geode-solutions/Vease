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
  // The user accepted an earlier version
  isTermsUpdate: Ref<boolean>;
  isAccepting: Ref<boolean>;
  // The last acceptance of the version shown could not be recorded
  hasAcceptFailed: Ref<boolean>;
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

interface RequiredTerms extends TermsText {
  isUpdate: boolean;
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

// The terms the user has to accept, none when the ones in force are accepted
async function fetchRequiredTerms(
  user: User | null | undefined,
): Promise<RequiredTerms | undefined> {
  const status = await requestTerms(user, cloud_api_schemas.cloud_api.terms.status);
  if (!isRecord(status)) {
    throw new TypeError("Invalid terms of use status");
  }
  if (status.accepted === true) {
    return undefined;
  }
  const terms = await fetchTermsText(user);
  return { ...terms, isUpdate: typeof status.acceptedVersion === "string" };
}

// Starts a request: a later request or a reset makes its answer stale, e.g. after a logout
function startRequest(latestRequest: Ref<number>): () => boolean {
  latestRequest.value += 1;
  const request = latestRequest.value;
  return () => request === latestRequest.value;
}

// Shared: the auth screen and the launcher read the same answer
function useTermsState(): TermsState {
  return {
    termsStatus: useState<TermsStatus>("terms_status", () => "checking"),
    termsVersion: useState<string | undefined>("terms_version", () => undefined),
    termsText: useState<string | undefined>("terms_text", () => undefined),
    isTermsUpdate: useState("terms_update", () => false),
    isAccepting: useState("terms_accepting", () => false),
    hasAcceptFailed: useState("terms_accept_failed", () => false),
  };
}

// The terms to accept, or none when the ones in force are accepted
function showTerms(state: TermsState, terms: RequiredTerms | undefined): void {
  state.termsStatus.value = terms ? "required" : "accepted";
  state.termsVersion.value = terms?.version;
  state.termsText.value = terms?.text;
  state.isTermsUpdate.value = terms?.isUpdate ?? false;
}

// Whether the same version is still to accept: a newer one explains itself on the screen
function isStillRequired({ termsStatus, termsVersion }: TermsState, version: string): boolean {
  return termsStatus.value === "required" && termsVersion.value === version;
}

// Drops the answer of the requests in flight, e.g. after a logout
function resetTermsState(state: TermsState, latestRequest: Ref<number>): void {
  startRequest(latestRequest);
  state.termsStatus.value = "checking";
  state.termsVersion.value = undefined;
  state.termsText.value = undefined;
  state.isTermsUpdate.value = false;
  state.hasAcceptFailed.value = false;
}

// Whether the signed in user accepted the terms of use in force, and the text to accept otherwise
function useTerms(): UseTermsReturn {
  const { user } = useAuth();
  const { VERSION } = useRuntimeConfig().public;
  const state = useTermsState();
  const { termsStatus, termsVersion, isAccepting, hasAcceptFailed } = state;
  const latestRequest = useState("terms_request", () => 0);

  async function checkTerms(): Promise<void> {
    const isCurrent = startRequest(latestRequest);
    termsStatus.value = "checking";
    try {
      const terms = await fetchRequiredTerms(user.value);
      if (isCurrent()) {
        showTerms(state, terms);
      }
    } catch (error) {
      consola.error("[Terms] Failed to check the terms of use:", error);
      if (isCurrent()) {
        termsStatus.value = "error";
      }
    }
  }

  async function acceptTerms(): Promise<void> {
    const version = termsVersion.value;
    if (version === undefined || isAccepting.value) {
      return;
    }
    const isCurrent = startRequest(latestRequest);
    isAccepting.value = true;
    hasAcceptFailed.value = false;
    try {
      const params = { version, appVersion: VERSION, platform: getPlatform() };
      await requestTerms(user.value, cloud_api_schemas.cloud_api.terms.accept, params);
      if (isCurrent()) {
        termsStatus.value = "accepted";
      }
    } catch (error) {
      // The terms may have changed since they were shown: show the ones in force
      consola.error("[Terms] Failed to accept the terms of use:", error);
      if (isCurrent()) {
        await checkTerms();
        hasAcceptFailed.value = isStillRequired(state, version);
      }
    } finally {
      isAccepting.value = false;
    }
  }

  function resetTerms(): void {
    resetTermsState(state, latestRequest);
  }

  return { ...state, checkTerms, acceptTerms, resetTerms };
}

export { useTerms };
