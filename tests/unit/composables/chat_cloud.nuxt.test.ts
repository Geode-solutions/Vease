import {
  type ApiRequest,
  ENTITLEMENT_SCHEMA_ID,
  KEY_SCHEMA_ID,
  chatState,
  lastTransportOptions,
  mockAuth,
  mockCloudApi,
  requestedSchemaIds,
  resetChatMocks,
} from "@vease_tests/utils/chat_harness";
import { INSTANCE_HEADERS, startInstance } from "@vease_tests/utils/instance_token_modes";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { appMode } from "@ogw_shared/app_mode";
import { flushPromises } from "@vue/test-utils";
import { setupActivePinia } from "@vease_tests/utils";
import { transportOptions } from "@vease_tests/utils/chat_transport_harness";
import type { useAppStore } from "@ogw_front/stores/app";
import type { useAuth } from "@vease/composables/auth";
import type { useChat } from "@ai-sdk/vue";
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

describe("the useVeaseChat composable with a logged in user", () => {
  beforeEach(() => {
    setupActivePinia();
    resetChatMocks(transportOptions);
    mockAuth(true);
  });

  test("checks the cloud AI entitlement with a bearer token", async () => {
    const apiSpy = mockCloudApi(true);
    useVeaseChat();
    await flushPromises();

    /* oxlint-disable no-unsafe-type-assertion -- expect.objectContaining is typed as `any`; this matcher genuinely satisfies the request schema type at runtime. */
    const entitlementSchema = expect.objectContaining({
      $id: ENTITLEMENT_SCHEMA_ID,
    }) as Parameters<ApiRequest>[0]["schema"];

    /* oxlint-enable no-unsafe-type-assertion */
    expect(apiSpy).toHaveBeenCalledWith({
      schema: entitlementSchema,
      headers: { Authorization: "Bearer token-123" },
    });
  });

  test("tells that the entitlement is being checked until Cloud-API answers", async () => {
    mockCloudApi(false);
    const { isCheckingEntitlement, notEntitled } = useVeaseChat();

    expect(isCheckingEntitlement.value).toBe(true);
    expect(notEntitled.value).toBe(false);

    await flushPromises();

    expect(isCheckingEntitlement.value).toBe(false);
    expect(notEntitled.value).toBe(true);
  });

  test("opens the chat when the entitlement cannot be checked", async () => {
    const apiSpy = mockCloudApi(true);
    apiSpy.mockRejectedValueOnce(new Error("network down"));
    const { isCheckingEntitlement, notEntitled } = useVeaseChat();
    await flushPromises();

    expect(isCheckingEntitlement.value).toBe(false);
    expect(notEntitled.value).toBe(false);
  });

  test("fetches the gateway key when the chat opens for an entitled account", async () => {
    const apiSpy = mockCloudApi(true);
    const { notEntitled } = useVeaseChat();
    await flushPromises();

    expect(notEntitled.value).toBe(false);
    expect(requestedSchemaIds(apiSpy)).toStrictEqual([ENTITLEMENT_SCHEMA_ID, KEY_SCHEMA_ID]);
    await expect(lastTransportOptions(transportOptions).body()).resolves.toStrictEqual({
      features: [],
      gatewayApiKey: "gateway-key",
    });
    expect(requestedSchemaIds(apiSpy)).toHaveLength(2);
  });

  test("marks an account that is not entitled, without fetching a gateway key", async () => {
    const apiSpy = mockCloudApi(false);
    const { notEntitled } = useVeaseChat();
    await flushPromises();

    expect(notEntitled.value).toBe(true);
    expect(requestedSchemaIds(apiSpy)).toStrictEqual([ENTITLEMENT_SCHEMA_ID]);
  });

  test("fetches the gateway key again with the next message when the first attempt failed", async () => {
    const apiSpy = mockCloudApi(true, 1);
    const { notEntitled } = useVeaseChat();
    await flushPromises();

    expect(notEntitled.value).toBe(false);
    await expect(lastTransportOptions(transportOptions).body()).resolves.toStrictEqual({
      features: [],
      gatewayApiKey: "gateway-key",
    });
    expect(requestedSchemaIds(apiSpy)).toStrictEqual([
      ENTITLEMENT_SCHEMA_ID,
      KEY_SCHEMA_ID,
      KEY_SCHEMA_ID,
    ]);
  });

  test("sends chat requests with a bearer token", async () => {
    mockCloudApi(true);
    useVeaseChat();

    await expect(lastTransportOptions(transportOptions).headers()).resolves.toStrictEqual({
      Authorization: "Bearer token-123",
    });
  });

  test("sends the app server of a cloud instance its token, and the Cloud API the user's", async () => {
    startInstance(appMode.CLOUD);
    const apiSpy = mockCloudApi(true);
    useVeaseChat();
    await flushPromises();

    await expect(lastTransportOptions(transportOptions).headers()).resolves.toStrictEqual(
      INSTANCE_HEADERS,
    );
    expect(apiSpy.mock.calls.map(([{ headers }]) => headers)).toStrictEqual([
      { Authorization: "Bearer token-123" },
      { Authorization: "Bearer token-123" },
    ]);
  });

  test.each([appMode.BROWSER, appMode.DESKTOP])(
    "keeps the user's token in the chat requests in %s mode",
    async (mode) => {
      startInstance(mode);
      mockCloudApi(true);
      useVeaseChat();

      await expect(lastTransportOptions(transportOptions).headers()).resolves.toStrictEqual({
        Authorization: "Bearer token-123",
      });
    },
  );

  test("forgets the entitlement and the gateway key on logout", async () => {
    mockCloudApi(true);
    useVeaseChat();
    await flushPromises();

    chatState.userRef.value = undefined;
    await flushPromises();

    await expect(lastTransportOptions(transportOptions).body()).resolves.toStrictEqual({
      features: [],
      gatewayApiKey: undefined,
    });
  });
});
