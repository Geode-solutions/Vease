import { type EventSourceState, getEventSourceState } from "@vease_tests/utils/event_source_mock";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { getBackStore, getHybridViewerStore } from "@vease/utils/external_stores";
import { connectToEventSource } from "@vease/utils/events/index";
import { flushPromises } from "@vue/test-utils";
import { importItem } from "@ogw_front/utils/import_workflow";
import opengeodeweb_back_schemas from "@geode/opengeodeweb-back/opengeodeweb_back_schemas.json";
import { setupActivePinia } from "@vease_tests/utils";
import { useActivityStore } from "@ogw_front/stores/activity";
import { useViewersStore } from "@ogw_front/stores/viewers";

vi.setConfig({ testTimeout: 10_000 });

const saveViewableFileId = opengeodeweb_back_schemas.opengeodeweb_back.save_viewable_file.$id;

// This runs before any import (including auto-imported `ref`), so the refs
// Are created lazily inside the vi.mock factory below and stored onto this
// Plain, hoisted holder that both the mock and the tests can access.
const eventSourceStateHolder = vi.hoisted((): { current: EventSourceState | undefined } => ({
  current: undefined,
}));

vi.mock(import("@vueuse/core"), async (importOriginal) => {
  const actual = await importOriginal();
  const eventSourceMock = await import("@vease_tests/utils/event_source_mock");
  eventSourceStateHolder.current = {
    event: ref<string | undefined>(undefined),
    data: ref<string | undefined>(undefined),
    status: ref("CLOSED"),
    error: ref<unknown>(undefined),
  };
  const mocked = {
    ...actual,
    useEventSource: vi.fn<() => EventSourceState>(() =>
      eventSourceMock.getEventSourceState(eventSourceStateHolder),
    ),
  };
  // `useEventSource`'s real signature is a generic overload set; the mock only
  // Implements the plain { event, data, status, error } shape this codebase reads.
  // oxlint-disable-next-line no-unsafe-type-assertion -- mock can't reproduce useEventSource's full generic overload set
  return mocked as unknown as typeof actual;
});

vi.mock(import("@vease/utils/external_stores"), () => ({
  getBackStore: vi.fn<typeof getBackStore>(),
  getHybridViewerStore: vi.fn<typeof getHybridViewerStore>(),
}));

vi.mock(import("@ogw_front/utils/import_workflow"), () => ({
  importItem: vi.fn<typeof importItem>().mockResolvedValue("new-item-id"),
}));

describe("events/index", () => {
  const remoteRenderMock = vi.fn<() => Promise<void>>().mockResolvedValue(undefined);

  beforeEach(() => {
    setupActivePinia();
    useViewersStore().viewers = [{ id: "viewer_1", name: "Viewer 1", view_id: "view_1" }];
    getEventSourceState(eventSourceStateHolder).event.value = undefined;
    getEventSourceState(eventSourceStateHolder).data.value = undefined;
    remoteRenderMock.mockClear();

    // oxlint-disable-next-line no-unsafe-type-assertion -- established pattern for mocking a partial store/return type, see tests/unit/server/utils/data_file.nuxt.test.ts
    vi.mocked(getBackStore).mockReturnValue({
      base_url: "http://localhost:5000",
    } as unknown as ReturnType<typeof getBackStore>);
    // oxlint-disable-next-line no-unsafe-type-assertion -- established pattern for mocking a partial store/return type, see tests/unit/server/utils/data_file.nuxt.test.ts
    vi.mocked(getHybridViewerStore).mockReturnValue({
      remoteRender: remoteRenderMock,
    } as unknown as ReturnType<typeof getHybridViewerStore>);
  });

  describe("connectToEventSource()", () => {
    test("does nothing when no event has been received yet", async () => {
      connectToEventSource();
      await flushPromises();

      expect(importItem).not.toHaveBeenCalled();
    });

    test("dispatches a matching event to its handler", async () => {
      const item = { id: "item-1", viewer_object_type: "model", geode_object_type: "BRep" };
      getEventSourceState(eventSourceStateHolder).event.value = saveViewableFileId;
      getEventSourceState(eventSourceStateHolder).data.value = JSON.stringify({ data: [item] });

      connectToEventSource();
      await flushPromises();

      expect(importItem).toHaveBeenCalledWith(item);
      expect(remoteRenderMock).toHaveBeenCalledWith();
    });

    test("a received event is logged in the activity panel", async () => {
      const item = { id: "item-3", viewer_object_type: "model", geode_object_type: "BRep" };
      getEventSourceState(eventSourceStateHolder).event.value = saveViewableFileId;
      getEventSourceState(eventSourceStateHolder).data.value = JSON.stringify({ data: [item] });

      connectToEventSource();
      await flushPromises();

      expect(useActivityStore().entries.at(-1)).toMatchObject({
        source: "events",
        kind: "event",
        route: saveViewableFileId,
        label: "1 object received",
      });
    });

    test("re-dispatches when a new event arrives after connecting", async () => {
      connectToEventSource();
      await flushPromises();

      const item = { id: "item-2", viewer_object_type: "model", geode_object_type: "BRep" };
      getEventSourceState(eventSourceStateHolder).event.value = saveViewableFileId;
      getEventSourceState(eventSourceStateHolder).data.value = JSON.stringify({ data: [item] });
      await flushPromises();

      expect(importItem).toHaveBeenCalledWith(item);
    });

    test("logs and skips a malformed JSON payload instead of throwing", async () => {
      getEventSourceState(eventSourceStateHolder).event.value = saveViewableFileId;
      getEventSourceState(eventSourceStateHolder).data.value = "{not valid json";

      expect(() => {
        connectToEventSource();
      }).not.toThrow();

      await flushPromises();

      expect(importItem).not.toHaveBeenCalled();
    });
  });
});
