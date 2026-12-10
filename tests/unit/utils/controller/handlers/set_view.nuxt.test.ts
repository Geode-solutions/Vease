import {
  IMAGE,
  MESH,
  MODEL,
  ONCE,
  VIEWER_IDS,
  dataStore,
  hybridViewerStore,
  setupViewStores,
} from "@vease_tests/utils/view_fixtures";
import { beforeEach, describe, expect, test, vi } from "vitest";
import type { getHybridViewerStore } from "@vease/utils/external_stores";
import { runControllerCommand } from "@vease_tests/utils/controller_command";
import type { useDataStore } from "@ogw_front/stores/data";
import type { useViewerStore } from "@ogw_front/stores/viewer";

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
    await expect(runControllerCommand("reset-view", {})).resolves.toStrictEqual({});
    expect(hybridViewerStore.resetCamera).toHaveBeenCalledTimes(ONCE);
  });

  test("focus focuses the camera on the whole data", async () => {
    await runControllerCommand("focus-view", { id: MODEL.data_id });

    expect(hybridViewerStore.focusCameraOnObject).toHaveBeenCalledWith(MODEL.data_id, []);
  });

  test("focus converts component geode ids to viewer ids", async () => {
    await runControllerCommand("focus-view", {
      id: MODEL.data_id,
      componentIds: ["block-a", "block-b"],
    });

    expect(dataStore.getMeshComponentsViewerIds).toHaveBeenCalledWith(MODEL.data_id, [
      "block-a",
      "block-b",
    ]);
    expect(hybridViewerStore.focusCameraOnObject).toHaveBeenCalledWith(MODEL.data_id, VIEWER_IDS);
  });

  test("focus accepts components of different types", async () => {
    await runControllerCommand("focus-view", {
      id: MODEL.data_id,
      componentIds: ["surface-a", "block-b"],
    });

    expect(dataStore.getMeshComponentsViewerIds).toHaveBeenCalledWith(MODEL.data_id, [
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
