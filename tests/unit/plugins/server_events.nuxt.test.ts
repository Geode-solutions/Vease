import { HEADERS_BY_MODE, startInstance } from "@vease_tests/utils/instance_token_modes";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { connectToEventSource } from "@vease/utils/events/index";
import { createTestingPinia } from "@pinia/testing";
import serverEventsPlugin from "@vease/plugins/server_events.client";
import { setActivePinia } from "pinia";
import { setBackBaseUrl } from "@ogw_shared/scripts";
import { useAppStore } from "@ogw_front/stores/app";
import { useBackStore } from "@ogw_front/stores/back";
import type { usePing } from "@ogw_internal/stores/microservice";

vi.setConfig({ testTimeout: 10_000 });

vi.mock(import("@ogw_shared/scripts"), async (importOriginal) => ({
  ...(await importOriginal()),
  setBackBaseUrl: vi.fn<typeof setBackBaseUrl>().mockResolvedValue(undefined),
}));

vi.mock(import("@vease/utils/events/index"), () => ({
  connectToEventSource: vi.fn<typeof connectToEventSource>(),
}));

// The back pings on connect: keep it off the network
vi.mock(import("@ogw_internal/stores/microservice"), async (importOriginal) => ({
  ...(await importOriginal()),
  usePing: (): ReturnType<typeof usePing> => ({
    start_ping: vi.fn<() => void>(),
    stop_ping: vi.fn<() => void>(),
  }),
}));

// `connect` is what every mode calls once the microservices exist; in cloud
// Mode it is the only one, since the microservices are never launched.
describe("server_events plugin", () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    // Keep the real `connect` actions so their $onAction hooks fire
    setActivePinia(createTestingPinia({ stubActions: false, createSpy: vi.fn }));
    await serverEventsPlugin(useNuxtApp());
  });

  test("connecting the back sends its URL to the server and listens to its events", async () => {
    const backStore = useBackStore();
    backStore.connect();

    expect(setBackBaseUrl).toHaveBeenCalledWith(useAppStore().base_url, backStore.base_url, {});

    await vi.waitFor(() => {
      expect(connectToEventSource).toHaveBeenCalledWith();
    });
  });

  test.each(HEADERS_BY_MODE)(
    "sends the back URL with the headers $headers in $mode mode",
    ({ mode, headers }) => {
      startInstance(mode);

      useBackStore().connect();

      expect(vi.mocked(setBackBaseUrl).mock.lastCall?.[2]).toStrictEqual(headers);
    },
  );
});
