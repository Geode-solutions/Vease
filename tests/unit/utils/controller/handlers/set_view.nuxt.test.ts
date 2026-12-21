import {
  BLOCK_IDS,
  IMAGE,
  MESH,
  MODEL,
  ONCE,
  ZOOM,
  dataStore,
  hybridViewerStore,
  setupViewStores,
} from "@vease_tests/utils/view_fixtures";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { expectRouteResponse } from "@vease_tests/utils/route_response";
import { getHybridViewerStore } from "@vease/utils/external_stores";
import { runControllerCommand } from "@vease_tests/utils/controller_command";
import type { useDataStore } from "@ogw_front/stores/data";
import type { useViewerStore } from "@ogw_front/stores/viewer";
import { useViewersStore } from "@ogw_front/stores/viewers";

vi.setConfig({ testTimeout: 10_000 });

vi.mock(import("@ogw_front/stores/data"), () => ({
  useDataStore: vi.fn<typeof useDataStore>(),
}));

vi.mock(import("@ogw_front/stores/viewer"), () => ({
  useViewerStore: vi.fn<typeof useViewerStore>(),
}));

vi.mock(import("@vease/utils/external_stores"), () => ({
  getHybridViewerStore: vi.fn<typeof getHybridViewerStore>(),
}));

describe("the view controller handlers", () => {
  beforeEach(async () => {
    await setupViewStores();
  });

  test("reset resets the camera", async () => {
    const result = await runControllerCommand("reset-view", {});

    expect(result).toStrictEqual({});

    expectRouteResponse("view/reset", result);

    expect(hybridViewerStore.resetCamera).toHaveBeenCalledTimes(ONCE);
  });

  test("reset acts on the first viewer only by default", async () => {
    useViewersStore().viewers = [
      { id: "viewer_1", name: "Viewer 1", view_id: "view_1" },
      { id: "viewer_2", name: "Viewer 2", view_id: "view_2" },
    ];

    await runControllerCommand("reset-view", {});

    expect(getHybridViewerStore).toHaveBeenCalledWith("viewer_1");
    expect(getHybridViewerStore).not.toHaveBeenCalledWith("viewer_2");
    expect(hybridViewerStore.resetCamera).toHaveBeenCalledTimes(ONCE);
  });

  test("reset acts on the named viewer only", async () => {
    useViewersStore().viewers = [
      { id: "viewer_1", name: "Viewer 1", view_id: "view_1" },
      { id: "viewer_2", name: "Viewer 2", view_id: "view_2" },
    ];

    await runControllerCommand("reset-view", { viewerId: "viewer_2" });

    expect(getHybridViewerStore).toHaveBeenCalledWith("viewer_2");
    expect(getHybridViewerStore).not.toHaveBeenCalledWith("viewer_1");
    expect(hybridViewerStore.resetCamera).toHaveBeenCalledTimes(ONCE);
  });

  test("reset rejects an unknown viewer", async () => {
    await expect(runControllerCommand("reset-view", { viewerId: "viewer_9" })).rejects.toThrow(
      'Unknown viewer "viewer_9"; open viewers: viewer_1',
    );
  });

  test("a camera move leaves the linked viewers to its own sync, which it waits for", async () => {
    const propagateCamera = vi.spyOn(useViewersStore(), "propagateCamera").mockResolvedValue();

    await runControllerCommand("reset-view");

    expect(hybridViewerStore.remoteCameraSynced).toHaveBeenCalledTimes(ONCE);
    expect(propagateCamera).not.toHaveBeenCalled();
  });

  test("camera-view propagates to the linked viewers", async () => {
    const propagateCamera = vi.spyOn(useViewersStore(), "propagateCamera").mockResolvedValue();

    await runControllerCommand("camera-view", { zoom: ZOOM, viewerId: "viewer_1" });

    expect(propagateCamera).toHaveBeenCalledWith("viewer_1");
  });

  test("camera with only a viewerId needs a camera setting", async () => {
    await expect(runControllerCommand("camera-view", { viewerId: "viewer_1" })).rejects.toThrow(
      "camera needs at least one of",
    );
  });

  test("reset rejects when no viewer is open", async () => {
    useViewersStore().viewers = [];

    await expect(runControllerCommand("reset-view")).rejects.toThrow("No viewer is open");
  });

  test("focus focuses the camera on the whole data", async () => {
    const result = await runControllerCommand("focus-view", { id: MODEL.data_id });

    expect(hybridViewerStore.focusCameraOnObject).toHaveBeenCalledWith(MODEL.data_id, []);

    expectRouteResponse("view/focus", result);
  });

  test("focus converts component geode ids to viewer ids", async () => {
    await runControllerCommand("focus-view", {
      id: MODEL.data_id,
      componentIds: ["block-a", "block-b"],
    });

    expect(dataStore.getMeshComponentsBlockIds).toHaveBeenCalledWith(MODEL.data_id, [
      "block-a",
      "block-b",
    ]);
    expect(hybridViewerStore.focusCameraOnObject).toHaveBeenCalledWith(MODEL.data_id, BLOCK_IDS);
  });

  test("focus accepts components of different types", async () => {
    await runControllerCommand("focus-view", {
      id: MODEL.data_id,
      componentIds: ["surface-a", "block-b"],
    });

    expect(dataStore.getMeshComponentsBlockIds).toHaveBeenCalledWith(MODEL.data_id, [
      "surface-a",
      "block-b",
    ]);
  });

  test("focus rejects component ids the model does not have", async () => {
    await expect(
      runControllerCommand("focus-view", { id: MODEL.data_id, componentIds: ["block-a", "nope"] }),
    ).rejects.toThrow(
      `"${MODEL.name}" has no component with geode id nope; read vease://data/${MODEL.data_id} for its components`,
    );
    expect(hybridViewerStore.focusCameraOnObject).not.toHaveBeenCalled();
  });

  test("focus rejects an unknown id", async () => {
    dataStore.item.mockRejectedValue(new Error("Item not found: nope"));

    await expect(runControllerCommand("focus-view", { id: "nope" })).rejects.toThrow(
      'No data with id "nope"',
    );
  });

  test("focus rejects componentIds on a mesh", async () => {
    dataStore.item.mockResolvedValue(MESH);

    await expect(
      runControllerCommand("focus-view", { id: MESH.data_id, componentIds: ["a"] }),
    ).rejects.toThrow("componentIds only applies to models");
  });

  test("focus focuses the camera on a whole image", async () => {
    dataStore.item.mockResolvedValue(IMAGE);

    await expect(runControllerCommand("focus-view", { id: IMAGE.data_id })).resolves.toStrictEqual({
      id: IMAGE.data_id,
    });
    expect(hybridViewerStore.focusCameraOnObject).toHaveBeenCalledWith(IMAGE.data_id, []);
  });

  test("focus rejects componentIds on an image", async () => {
    dataStore.item.mockResolvedValue(IMAGE);

    await expect(
      runControllerCommand("focus-view", { id: IMAGE.data_id, componentIds: ["a"] }),
    ).rejects.toThrow("componentIds only applies to models");
    expect(dataStore.getMeshComponentGeodeIds).not.toHaveBeenCalled();
    expect(hybridViewerStore.focusCameraOnObject).not.toHaveBeenCalled();
  });
});
