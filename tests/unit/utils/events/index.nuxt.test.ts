import { type SseStream, sseStream } from "@vease_tests/utils/sse_stream";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { type harmonizeCrs, importItem } from "@ogw_front/utils/import_workflow";
import { connectToEventSource } from "@vease/utils/events/index";
import { flushPromises } from "@vue/test-utils";
import opengeodeweb_back_schemas from "@geode/opengeodeweb-back/opengeodeweb_back_schemas.json";
import { renderEveryViewer } from "@ogw_front/utils/render_every_viewer";
import { setupActivePinia } from "@vease_tests/utils";
import { useActivityStore } from "@ogw_front/stores/activity";
import { useBackStore } from "@ogw_front/stores/back";
import { useInfraStore } from "@ogw_front/stores/infra";

vi.setConfig({ testTimeout: 10_000 });

const saveViewableFileId = opengeodeweb_back_schemas.opengeodeweb_back.save_viewable_file.$id;

function savedEvent(data: string): string {
  return `event: ${saveViewableFileId}\ndata: ${data}\n\n`;
}

vi.mock(import("@ogw_front/utils/render_every_viewer"), () => ({
  renderEveryViewer: vi.fn<typeof renderEveryViewer>(),
}));

vi.mock(import("@ogw_front/utils/import_workflow"), () => ({
  importItem: vi.fn<typeof importItem>().mockResolvedValue("new-item-id"),
  harmonizeCrs: vi.fn<typeof harmonizeCrs>().mockResolvedValue(undefined),
}));

describe("events/index", () => {
  let stream: SseStream = sseStream();
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    setupActivePinia();
    stream = sseStream();
    fetchMock.mockReset();
    fetchMock.mockResolvedValue(stream.response);
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe("connectToEventSource()", () => {
    test("does nothing when no event has been received yet", async () => {
      connectToEventSource();
      await flushPromises();

      expect(importItem).not.toHaveBeenCalled();
    });

    test("dispatches a matching event to its handler", async () => {
      const item = { id: "item-1", viewer_object_type: "model", geode_object_type: "BRep" };
      stream.push(savedEvent(JSON.stringify({ data: [item] })));

      connectToEventSource();

      await vi.waitFor(() => {
        expect(importItem).toHaveBeenCalledWith(item);
      });

      expect(renderEveryViewer).toHaveBeenCalledWith();
    });

    test("a received event is logged in the activity panel", async () => {
      const item = { id: "item-3", viewer_object_type: "model", geode_object_type: "BRep" };
      stream.push(savedEvent(JSON.stringify({ data: [item] })));

      connectToEventSource();

      await vi.waitFor(() => {
        expect(useActivityStore().entries.at(-1)).toMatchObject({
          source: "events",
          kind: "event",
          route: saveViewableFileId,
          label: "1 object received",
        });
      });
    });

    test("re-dispatches when a new event arrives after connecting", async () => {
      connectToEventSource();
      await flushPromises();

      const item = { id: "item-2", viewer_object_type: "model", geode_object_type: "BRep" };
      stream.push(savedEvent(JSON.stringify({ data: [item] })));

      await vi.waitFor(() => {
        expect(importItem).toHaveBeenCalledWith(item);
      });
    });

    test("logs and skips a malformed JSON payload instead of throwing", async () => {
      stream.push(savedEvent("{not valid json"));

      expect(() => {
        connectToEventSource();
      }).not.toThrow();

      await flushPromises();

      expect(importItem).not.toHaveBeenCalled();
    });

    test("event stream sends the instance token header", async () => {
      useInfraStore().set_microservices_token("instance-token");

      connectToEventSource();

      await vi.waitFor(() => {
        expect(fetchMock).toHaveBeenCalledWith(
          `${useBackStore().base_url}/events`,
          expect.objectContaining({
            headers: { Accept: "text/event-stream", Authorization: "Bearer instance-token" },
          }),
        );
      });
    });
  });
});
