import { type MockInstance, vi } from "vitest";
import { computed, ref } from "vue";
import type { UIMessage } from "ai";
import { useAPIStore } from "@ogw_front/stores/api";
import { useAppStore } from "@ogw_front/stores/app";
import { useAuth } from "@vease/composables/auth";
import { useChat } from "@ai-sdk/vue";
import { useState } from "#imports";

// The subset of the transport options the composable sets, with the
// Callback shapes it uses (the SDK types them as wider `Resolvable`s).
interface ChatRequestOptions {
  id: string;
  messages: UIMessage[];
  body: Record<string, unknown> | undefined;
  trigger: "submit-message" | "regenerate-message";
  messageId: string | undefined;
}

interface TransportOptions {
  prepareSendMessagesRequest: (options: ChatRequestOptions) => { api: string; body: object };
  headers: () => Promise<Record<string, string>>;
  body: () => Promise<object>;
}

// What the app store points to on cloud: the session's Cloud Run instance, not the page origin
const APP_BASE_URL = "https://session.a.run.app:443/server";
const ENTITLEMENT_SCHEMA_ID = "cloud_api/ai/entitlement";
const KEY_SCHEMA_ID = "cloud_api/ai/key";

const mockUser = { getIdToken: vi.fn<() => Promise<string>>().mockResolvedValue("token-123") };
type ApiRequest = ReturnType<typeof useAPIStore>["request"];

// Recreated for every test: composables built outside a component never stop
// Their watchers, so sharing these refs would wake up previous tests' instances.
const chatState = {
  userRef: ref<typeof mockUser | undefined>(undefined),
  chatStatus: ref<string>("ready"),
  chatMessages: ref<UIMessage[]>([]),
};

function mockAuth(authenticated: boolean): void {
  const { userRef } = chatState;
  userRef.value = authenticated ? mockUser : undefined;
  useState("terms_status").value = "accepted";
  vi.mocked(useAuth).mockReturnValue(
    // oxlint-disable-next-line no-unsafe-type-assertion -- simplified mock cast to full composable return type, established repo pattern.
    {
      user: userRef,
      isUserAuthenticated: computed(() => userRef.value !== undefined),
    } as unknown as ReturnType<typeof useAuth>,
  );
}

// The first `failingKeyRequests` gateway key requests fail, as on a network error
function mockCloudApi(cloudAllowed: boolean, failingKeyRequests = 0): MockInstance<ApiRequest> {
  const responseBySchemaId = new Map<string, unknown>([
    [ENTITLEMENT_SCHEMA_ID, { cloudAllowed }],
    [KEY_SCHEMA_ID, { apiKeyString: "gateway-key" }],
  ]);
  let remainingKeyFailures = failingKeyRequests;
  const apiStore = useAPIStore();
  return vi
    .spyOn(apiStore, "request")
    .mockImplementation(async ({ schema }: { schema: { $id: string } }) => {
      await Promise.resolve();
      if (schema.$id === KEY_SCHEMA_ID && remainingKeyFailures > 0) {
        remainingKeyFailures -= 1;
        throw new Error("network down");
      }
      return responseBySchemaId.get(schema.$id);
    });
}

function requestedSchemaIds(apiSpy: MockInstance<ApiRequest>): string[] {
  return apiSpy.mock.calls.map(([{ schema }]) => schema.$id);
}

function lastTransportOptions(transportOptions: TransportOptions[]): TransportOptions {
  const options = transportOptions.at(-1);
  if (options === undefined) {
    throw new Error("No chat transport was created");
  }
  return options;
}

// To call in beforeEach, after setupActivePinia(). Requires the test file to vi.mock the
// Auth composable, the app store and the useChat composable.
function resetChatMocks(transportOptions: TransportOptions[]): void {
  vi.clearAllMocks();
  transportOptions.length = 0;
  chatState.userRef = ref<typeof mockUser | undefined>(undefined);
  chatState.chatStatus = ref<string>("ready");
  chatState.chatMessages = ref<UIMessage[]>([]);
  mockAuth(false);
  vi.mocked(useAppStore).mockReturnValue(
    // oxlint-disable-next-line no-unsafe-type-assertion -- simplified mock cast to full store return type, established repo pattern.
    { base_url: APP_BASE_URL } as unknown as ReturnType<typeof useAppStore>,
  );
  const useChatStub = {
    messages: chatState.chatMessages,
    regenerate: vi.fn<() => Promise<void>>(),
    sendMessage: vi.fn<() => void>(),
    status: chatState.chatStatus,
    error: ref<Error | undefined>(undefined),
    stop: vi.fn<() => void>(),
    clearError: vi.fn<() => void>(),
  };
  vi.mocked(useChat).mockReturnValue(
    // oxlint-disable-next-line no-unsafe-type-assertion -- simplified mock cast to full composable return type, established repo pattern.
    useChatStub as unknown as ReturnType<typeof useChat>,
  );
}

export {
  APP_BASE_URL,
  type ApiRequest,
  ENTITLEMENT_SCHEMA_ID,
  KEY_SCHEMA_ID,
  type TransportOptions,
  chatState,
  lastTransportOptions,
  mockAuth,
  mockCloudApi,
  requestedSchemaIds,
  resetChatMocks,
};
