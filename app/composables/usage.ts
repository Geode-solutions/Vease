// Third party imports
import { consola } from "consola";

// Local imports
import cloud_api_schemas, {
  type UsageSessionParams,
} from "@geode/cloud-api/cloud_api_typed_schemas.js";
import { Status } from "@ogw_front/utils/status";
import { appMode } from "@ogw_shared/app_mode";
import { useAPIStore } from "@ogw_front/stores/api";
import { useAuth } from "@vease/composables/auth";
import { useInfraStore } from "@ogw_front/stores/infra";

type UsageMode = UsageSessionParams["mode"];

function isUsageMode(mode: string): mode is UsageMode {
  return Object.values(appMode).includes(mode);
}

interface UseUsageReturn {
  reportUsageSession: () => Promise<void>;
}

// Reports one usage session to the Cloud API per app launch, once the app is created for a logged in user
function useUsage(): UseUsageReturn {
  const infraStore = useInfraStore();
  const APIStore = useAPIStore();
  const { user } = useAuth();
  const { VERSION } = useRuntimeConfig().public;
  // Shared: a remount of the caller must not report the same launch again
  const isSessionReported = useState("usage_session_reported", () => false);

  // Fire and forget: a failure is only logged, the user is not warned
  async function reportUsageSession(): Promise<void> {
    const currentUser = user.value;
    const mode = infraStore.app_mode;
    if (isSessionReported.value || !currentUser || !isUsageMode(mode)) {
      return;
    }
    isSessionReported.value = true;
    try {
      const schema = cloud_api_schemas.cloud_api.usage.session;
      const params = {
        mode,
        version: VERSION,
        platform: navigator.platform,
      };
      const headers = { Authorization: `Bearer ${await currentUser.getIdToken()}` };
      await APIStore.request({ schema, params, headers }, { skip_feedback_error: true });
    } catch (error) {
      consola.error("[Usage] Failed to report the usage session:", error);
    }
  }

  watch(
    () => infraStore.status === Status.CREATED && Boolean(user.value),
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
