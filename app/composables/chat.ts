// Third party imports
import { DefaultChatTransport } from "ai";
import { useChat } from "@ai-sdk/vue";

// Local imports
import { type GuideEntry, useFeatureGuide } from "@vease/composables/feature_guide";
import { appServerHeaders, appServerUrl } from "@vease/utils/app_server_url";
import { authorizationHeaders } from "@ogw_front/utils/auth_headers";
import cloud_api_schemas from "@geode/cloud-api/cloud_api_typed_schemas.js";
import { isCloudMode } from "@ogw_front/utils/stores";
import { useAPIStore } from "@ogw_front/stores/api";
import { useAuth } from "@vease/composables/auth";

const CHAT_ROUTE = "/api/llm/chat";

type AuthUser = ReturnType<typeof useAuth>["user"];

interface CloudAiAccess {
  isCheckingEntitlement: ComputedRef<boolean>;
  notEntitled: ComputedRef<boolean>;
  gatewayApiKey: Ref<string | undefined>;
  ensureGatewayKey: () => Promise<void>;
}

interface VeaseChatReturn extends Pick<
  ReturnType<typeof useChat>,
  "messages" | "sendMessage" | "regenerate" | "status" | "error" | "stop" | "clearError"
> {
  isCheckingEntitlement: ComputedRef<boolean>;
  notEntitled: ComputedRef<boolean>;
}

// The cloud AI entitlement of the signed in user, and the AI Gateway key fetched for an entitled one
function useCloudAiAccess(user: AuthUser): CloudAiAccess {
  const APIStore = useAPIStore();
  // Undefined until the entitlement of the signed in user is known, or if it could not be checked
  const isCloudAiAllowed = ref<boolean | undefined>(undefined);
  const isEntitlementPending = ref(false);
  const gatewayApiKey = ref<string | undefined>(undefined);

  const isCheckingEntitlement = computed(() => Boolean(user.value) && isEntitlementPending.value);
  const notEntitled = computed(() => Boolean(user.value) && isCloudAiAllowed.value === false);

  async function ensureGatewayKey(): Promise<void> {
    if (gatewayApiKey.value !== undefined || !user.value) {
      return;
    }
    const { apiKeyString } = await APIStore.request({
      schema: cloud_api_schemas.cloud_api.ai.key,
      headers: authorizationHeaders(await user.value.getIdToken()),
    });
    gatewayApiKey.value = apiKeyString;
  }

  async function refreshCloudEntitlement(): Promise<void> {
    isCloudAiAllowed.value = undefined;
    gatewayApiKey.value = undefined;
    if (!user.value) {
      return;
    }
    isEntitlementPending.value = true;
    try {
      const { cloudAllowed } = await APIStore.request({
        schema: cloud_api_schemas.cloud_api.ai.entitlement,
        headers: authorizationHeaders(await user.value.getIdToken()),
      });
      isCloudAiAllowed.value = cloudAllowed;
      if (cloudAllowed) {
        await ensureGatewayKey();
      }
    } catch {
      // Reported by the API store: the chat opens anyway and fetches the key with the next message
    } finally {
      isEntitlementPending.value = false;
    }
  }

  watch(user, refreshCloudEntitlement, { immediate: true });

  return { isCheckingEntitlement, notEntitled, gatewayApiKey, ensureGatewayKey };
}

export function useVeaseChat(): VeaseChatReturn {
  const { user } = useAuth();
  const { isCheckingEntitlement, notEntitled, gatewayApiKey, ensureGatewayKey } =
    useCloudAiAccess(user);
  const featureGuide = useFeatureGuide();

  const { messages, sendMessage, regenerate, status, error, stop, clearError } = useChat({
    transport: new DefaultChatTransport({
      prepareSendMessagesRequest: (request): { api: string; body: object } => ({
        api: appServerUrl(CHAT_ROUTE),
        body: {
          ...request.body,
          id: request.id,
          messages: request.messages,
          trigger: request.trigger,
          messageId: request.messageId,
        },
      }),
      // The app server of a cloud instance takes the instance token, never the one of the user
      headers: async (): Promise<Record<string, string>> => {
        if (isCloudMode()) {
          return appServerHeaders();
        }
        return authorizationHeaders(await user.value?.getIdToken());
      },
      // The key is fetched when the chat opens, and again here if that first attempt failed
      body: async (): Promise<{ gatewayApiKey: string | undefined; features: GuideEntry[] }> => {
        await ensureGatewayKey();
        return { gatewayApiKey: gatewayApiKey.value, features: featureGuide() };
      },
    }),
  });

  return {
    messages,
    sendMessage,
    regenerate,
    status,
    error,
    stop,
    clearError,
    isCheckingEntitlement,
    notEntitled,
  };
}
