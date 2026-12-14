// Third party imports
import { consola } from "consola";

// Local imports
import cloud_api_schemas, {
  type UsageSessionParams,
} from "@geode/cloud-api/cloud_api_typed_schemas.js";
import { Status } from "@ogw_front/utils/status";
import { authorizationHeaders } from "@ogw_front/utils/auth_headers";
import { fetchSchema } from "@ogw_shared/utils/fetch_schema";
import { useAuth } from "@vease/composables/auth";
import { useInfraStore } from "@ogw_front/stores/infra";

type UsageMode = UsageSessionParams["mode"];

// The modes the Cloud API records, from its schema
const USAGE_MODES: readonly string[] =
  cloud_api_schemas.cloud_api.usage.session.properties.mode.enum;

const UNKNOWN_PLATFORM = "unknown";

function isUsageMode(mode: string): mode is UsageMode {
  return USAGE_MODES.includes(mode);
}

function getPlatform(): string {
  const platform = navigator.platform.trim();
  return platform === "" ? UNKNOWN_PLATFORM : platform;
}

interface UseUsageReturn {
  reportUsageSession: () => Promise<void>;
}

// Reports one usage session to the Cloud API per app launch, once the app is created for a logged in user
function useUsage(): UseUsageReturn {
  const infraStore = useInfraStore();
  const { user, isUserAuthenticated } = useAuth();
  const { CLOUD_API_URL, VERSION } = useRuntimeConfig().public;
  // Shared: a remount of the caller must not report the same launch again
  const isSessionReported = useState("usage_session_reported", () => false);

  // Fire and forget: bypasses APIStore so telemetry failures never clutter the activity panel or feedback toast
  async function reportUsageSession(): Promise<void> {
    const currentUser = user.value;
    const mode = infraStore.app_mode;
    if (
      isSessionReported.value ||
      !isUserAuthenticated.value ||
      !currentUser ||
      !isUsageMode(mode)
    ) {
      return;
    }
    isSessionReported.value = true;
    try {
      const schema = cloud_api_schemas.cloud_api.usage.session;
      const params = {
        mode,
        version: VERSION,
        platform: getPlatform(),
      };
      const headers = authorizationHeaders(await currentUser.getIdToken());
      await fetchSchema({ schema, params, baseURL: CLOUD_API_URL, headers });
    } catch (error) {
      consola.error("[Usage] Failed to report the usage session:", error);
    }
  }

  watch(
    () => infraStore.status === Status.CREATED && isUserAuthenticated.value,
    (isLaunched) => {
      if (isLaunched) {
        void reportUsageSession();
      }
    },
    { immediate: true },
  );

  return { reportUsageSession };
}

export { useUsage };
