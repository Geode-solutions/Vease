import { type MockInstance, afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { createToolMounter, setupActivePinia, withSetup } from "@vease_tests/utils";
import {
  createObjectSchema as schema,
  stubCreateObjectStores,
} from "@vease_tests/utils/create_object_stubs";
import { flushPromises } from "@vue/test-utils";
import type { getBackStore } from "@vease/utils/external_stores";
import { importItem } from "@ogw_front/utils/import_workflow";
import { renderEveryViewer } from "@ogw_front/utils/render_every_viewer";
import { useCreateObjectTool } from "@vease/composables/create_object";
import { useCrsStore } from "@ogw_front/stores/crs";
import { useViewerStore } from "@ogw_front/stores/viewer";
import { useViewersStore } from "@ogw_front/stores/viewers";

vi.setConfig({ testTimeout: 10_000 });

vi.mock(import("@vease/utils/external_stores"), () => ({
  getBackStore: vi.fn<typeof getBackStore>(),
}));

vi.mock(import("@ogw_front/utils/render_every_viewer"), () => ({
  renderEveryViewer: vi.fn<typeof renderEveryViewer>(),
}));

vi.mock(import("@ogw_front/utils/import_workflow"), () => ({
  importItem: vi.fn<typeof importItem>().mockResolvedValue("new-item-id"),
}));

// Same window-Escape-listener leak concern as create_object.nuxt.test.ts:
// See createToolMounter()'s comment in tests/utils.ts for details.
const { mountTool, unmountAll } = createToolMounter();

type ViewerStore = ReturnType<typeof useViewerStore>;

describe("useCreateObjectTool composable interactions", () => {
  const requestMock = vi.fn<() => Promise<{ id: string }>>().mockResolvedValue({ id: "created" });
  let viewerRequestMock: MockInstance<ViewerStore["request"]> = vi.fn<ViewerStore["request"]>();

  beforeEach(() => {
    setupActivePinia();
    useViewersStore().viewers = [{ id: "viewer_1", name: "Viewer 1", view_id: "view_1" }];
    requestMock.mockClear();
    // The preview watcher calls the real viewer store, which validates params
    // Against the JSON-RPC schema; stub it out so preview assertions don't
    // Depend on knowing every allowed schema value.
    viewerRequestMock = stubCreateObjectStores(requestMock);
  });

  afterEach(() => {
    unmountAll();
  });

  describe("createObject", () => {
    test("does nothing when there are not enough valid points", async () => {
      const { result } = mountTool(() =>
        useCreateObjectTool({ namePrefix: "Curve", minPoints: 2, schema }),
      );

      await result.createObject();

      expect(requestMock).not.toHaveBeenCalled();
    });

    test("submits valid points, imports the result and re-renders", async () => {
      const getAdditionalPayload = vi
        .fn<(points: unknown[]) => Record<string, unknown>>()
        .mockReturnValue({ extra: true });
      const { result } = mountTool(() =>
        useCreateObjectTool({ namePrefix: "Curve", minPoints: 2, schema, getAdditionalPayload }),
      );
      result.points.value[0] = { x: 1, y: 2, z: 3 };
      result.points.value[1] = { x: 4, y: 5, z: 6 };

      await result.createObject();

      expect(requestMock).toHaveBeenCalledWith({
        schema,
        params: {
          name: "Curve",
          points: [
            { x: 1, y: 2, z: 3 },
            { x: 4, y: 5, z: 6 },
          ],
          extra: true,
        },
      });
      expect(importItem).toHaveBeenCalledWith({ id: "created" });
      expect(renderEveryViewer).toHaveBeenCalledWith();
      // The composable resets the points to empty right after this call.
      expect(result.points.value.every((point) => point.x === "")).toBe(true);
    });

    test("creates the object in the project crs", async () => {
      const crs = { authority: "EPSG", code: "2154", name: "RGF93 v1 / Lambert-93" };
      useCrsStore().setProjectCrs(crs);
      const { result } = mountTool(() =>
        useCreateObjectTool({ namePrefix: "Point", minPoints: 1, schema }),
      );
      result.points.value[0] = { x: 1, y: 2, z: 3 };

      await result.createObject();

      expect(requestMock).toHaveBeenCalledWith({
        schema,
        params: { name: "Point", points: [{ x: 1, y: 2, z: 3 }], crs },
      });
    });

    test("sends no crs without a project crs", async () => {
      const { result } = mountTool(() =>
        useCreateObjectTool({ namePrefix: "Point", minPoints: 1, schema }),
      );
      result.points.value[0] = { x: 1, y: 2, z: 3 };

      await result.createObject();

      expect(requestMock.mock.calls).toStrictEqual([
        [{ schema, params: { name: "Point", points: [{ x: 1, y: 2, z: 3 }] } }],
      ]);
    });

    test("resets loading state even if the request fails", async () => {
      requestMock.mockRejectedValueOnce(new Error("boom"));
      const { result } = mountTool(() =>
        useCreateObjectTool({ namePrefix: "Curve", minPoints: 2, schema }),
      );
      result.points.value[0] = { x: 1, y: 2, z: 3 };
      result.points.value[1] = { x: 4, y: 5, z: 6 };

      await expect(result.createObject()).rejects.toThrow("boom");

      expect(result.loading.value).toBe(false);
    });
  });

  describe("preview requests", () => {
    test("requests a preview immediately and on point changes when previewStyle is set", async () => {
      const { result } = mountTool(() =>
        useCreateObjectTool({
          namePrefix: "Curve",
          minPoints: 1,
          schema,
          previewStyle: "curve",
          getPreviewParams: () => ({ color: "red" }),
        }),
      );
      await flushPromises();

      expect(viewerRequestMock).toHaveBeenCalledWith(
        expect.objectContaining({
          params: { viewer_id: "viewer_1", points: [], style: "curve", color: "red" },
        }),
      );

      viewerRequestMock.mockClear();
      result.points.value[0] = { x: 1, y: 2, z: 3 };
      await flushPromises();

      expect(viewerRequestMock).toHaveBeenCalledWith(
        expect.objectContaining({
          params: {
            viewer_id: "viewer_1",
            points: [{ x: 1, y: 2, z: 3 }],
            style: "curve",
            color: "red",
          },
        }),
      );
    });

    test("requests the preview in every viewer, including one created later", async () => {
      useViewersStore().viewers = [
        { id: "viewer_1", name: "Viewer 1", view_id: "view_1" },
        { id: "viewer_2", name: "Viewer 2", view_id: "view_2" },
      ];
      mountTool(() =>
        useCreateObjectTool({ namePrefix: "Curve", minPoints: 1, schema, previewStyle: "curve" }),
      );
      await flushPromises();

      expect(viewerRequestMock).toHaveBeenCalledWith(
        expect.objectContaining({ params: { viewer_id: "viewer_1", points: [], style: "curve" } }),
      );
      expect(viewerRequestMock).toHaveBeenCalledWith(
        expect.objectContaining({ params: { viewer_id: "viewer_2", points: [], style: "curve" } }),
      );

      viewerRequestMock.mockClear();
      useViewersStore().viewers.push({ id: "viewer_3", name: "Viewer 3", view_id: "view_3" });
      await flushPromises();

      expect(viewerRequestMock).toHaveBeenCalledWith(
        expect.objectContaining({ params: { viewer_id: "viewer_3", points: [], style: "curve" } }),
      );
    });

    test("does not request a preview when previewStyle is not set", async () => {
      mountTool(() => useCreateObjectTool({ namePrefix: "Curve", minPoints: 1, schema }));
      await flushPromises();

      expect(viewerRequestMock).not.toHaveBeenCalled();
    });
  });

  describe("unmount cleanup", () => {
    test("stops picking mode and clears the preview on unmount", async () => {
      const { result, unmount } = withSetup(() =>
        useCreateObjectTool({ namePrefix: "Curve", minPoints: 1, schema, previewStyle: "curve" }),
      );
      await flushPromises();
      const viewerStore = useViewerStore();
      const toggleSpy = vi.spyOn(viewerStore, "toggle_picking_mode");
      result.togglePickMode();
      viewerRequestMock.mockClear();

      unmount();
      await flushPromises();

      expect(toggleSpy).toHaveBeenCalledWith(false);
      expect(viewerRequestMock).toHaveBeenCalledWith(
        expect.objectContaining({
          params: { viewer_id: "viewer_1", points: [], style: "curve" },
        }),
      );
    });
  });
});
