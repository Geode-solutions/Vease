import {
  APP_BASE_URL,
  lastTransportOptions,
  mockCloudApi,
  resetChatMocks,
} from "@vease_tests/utils/chat_harness";
import { DefaultChatTransport, type UIMessage } from "ai";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { flushPromises } from "@vue/test-utils";
import { setupActivePinia } from "@vease_tests/utils";
import { transportOptions } from "@vease_tests/utils/chat_transport_harness";
import type { useAppStore } from "@ogw_front/stores/app";
import type { useAuth } from "@vease/composables/auth";
import { useChat } from "@ai-sdk/vue";
import { useVeaseChat } from "@vease/composables/chat";

vi.setConfig({ testTimeout: 10_000 });

vi.mock(import("ai"), async (importOriginal) => {
  const actual = await importOriginal();
  const { recordingChatTransport } = await import("@vease_tests/utils/chat_transport_harness");
  return { ...actual, DefaultChatTransport: recordingChatTransport(actual.DefaultChatTransport) };
});

vi.mock(import("@ai-sdk/vue"), () => ({
  // oxlint-disable-next-line no-unsafe-type-assertion -- the mock collapses useChat's generic signature to a concrete instantiation, which is enough for this test.
  useChat: vi.fn<() => unknown>() as unknown as typeof useChat,
}));

vi.mock(import("@vease/composables/auth"), () => ({
  useAuth: vi.fn<typeof useAuth>(),
}));

vi.mock(import("@ogw_front/stores/app"), () => ({
  useAppStore: vi.fn<typeof useAppStore>(),
}));

describe("the useVeaseChat composable", () => {
  beforeEach(() => {
    setupActivePinia();
    resetChatMocks(transportOptions);
  });

  test("initializes useChat with a transport", () => {
    const chat = useVeaseChat();

    // oxlint-disable-next-line no-unsafe-type-assertion -- expect.any() is typed as `any`; this matcher genuinely satisfies DefaultChatTransport at runtime.
    const anyTransport = expect.any(DefaultChatTransport) as DefaultChatTransport<UIMessage>;

    expect(useChat).toHaveBeenCalledWith({ transport: anyTransport });
    expect(chat.messages.value).toStrictEqual([]);
    expect(chat.status.value).toBe("ready");
  });

  test("sends the messages to the chat endpoint of the app server", () => {
    useVeaseChat();

    const request = lastTransportOptions(transportOptions).prepareSendMessagesRequest({
      id: "chat-id",
      messages: [],
      body: { gatewayApiKey: "gateway-key" },
      trigger: "submit-message",
      messageId: undefined,
    });

    expect(request).toStrictEqual({
      api: `${APP_BASE_URL}/api/llm/chat`,
      body: {
        gatewayApiKey: "gateway-key",
        id: "chat-id",
        messages: [],
        trigger: "submit-message",
        messageId: undefined,
      },
    });
  });

  describe("when no user is logged in", () => {
    test("leaves the cloud API alone and lets the sign in screen explain", async () => {
      const apiSpy = mockCloudApi(true);
      const { isCheckingEntitlement, notEntitled } = useVeaseChat();
      await flushPromises();

      expect(apiSpy).not.toHaveBeenCalled();
      expect(isCheckingEntitlement.value).toBe(false);
      expect(notEntitled.value).toBe(false);
    });

    test("sends chat requests without an authorization header nor gateway key", async () => {
      useVeaseChat();
      const { headers, body } = lastTransportOptions(transportOptions);

      await expect(headers()).resolves.toStrictEqual({});
      await expect(body()).resolves.toStrictEqual({ features: [], gatewayApiKey: undefined });
    });
  });
});
