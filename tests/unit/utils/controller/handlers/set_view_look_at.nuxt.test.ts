import {
  ANIMATION_MS,
  BLOCK_IDS,
  CENTER,
  FINAL_CAMERA_OPTIONS,
  MESH,
  MODEL,
  NORMAL,
  NORTH,
  ONCE,
  VIEW_ANGLE,
  dataStore,
  hybridViewerStore,
  setupViewStores,
} from "@vease_tests/utils/view_fixtures";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { expectRouteResponse } from "@vease_tests/utils/route_response";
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

describe("the view controller look_at handler", () => {
  beforeEach(async () => {
    await setupViewStores();
  });

  test("look_at looks at a center from a direction", async () => {
    await runControllerCommand("look-at-view", {
      center: CENTER,
      direction: NORMAL,
      viewUp: NORTH,
      viewAngle: 20,
    });

    expect(hybridViewerStore.lookAt).toHaveBeenCalledWith({
      center: CENTER,
      direction: NORMAL,
      viewUp: NORTH,
      viewAngle: 20,
      blockIds: [],
    });
    expect(dataStore.item).not.toHaveBeenCalled();
  });

  test("look_at fits a data seen from a direction", async () => {
    await runControllerCommand("look-at-view", { id: MESH.data_id, direction: NORMAL });

    expect(dataStore.item).toHaveBeenCalledWith(MESH.data_id);
    expect(hybridViewerStore.lookAt).toHaveBeenCalledWith({
      dataId: MESH.data_id,
      direction: NORMAL,
      blockIds: [],
    });
  });

  test("look_at fits model components given by geode ids", async () => {
    await runControllerCommand("look-at-view", {
      id: MODEL.data_id,
      componentIds: ["block-a", "block-b"],
      center: CENTER,
      direction: NORMAL,
    });

    expect(dataStore.getMeshComponentsBlockIds).toHaveBeenCalledWith(MODEL.data_id, [
      "block-a",
      "block-b",
    ]);
    expect(hybridViewerStore.lookAt).toHaveBeenCalledWith({
      dataId: MODEL.data_id,
      center: CENTER,
      direction: NORMAL,
      blockIds: BLOCK_IDS,
    });
  });

  test("look_at needs a center or an id", async () => {
    await expect(runControllerCommand("look-at-view", { direction: NORMAL })).rejects.toThrow(
      "look_at needs a center or an id",
    );
    expect(hybridViewerStore.lookAt).not.toHaveBeenCalled();
  });

  test("look_at rejects componentIds without an id", async () => {
    await expect(
      runControllerCommand("look-at-view", {
        center: CENTER,
        componentIds: ["block-a"],
        direction: NORMAL,
      }),
    ).rejects.toThrow("componentIds needs the id of their model");
    expect(hybridViewerStore.lookAt).not.toHaveBeenCalled();
  });

  test("look_at rejects componentIds on a mesh", async () => {
    dataStore.item.mockResolvedValue(MESH);

    await expect(
      runControllerCommand("look-at-view", {
        id: MESH.data_id,
        componentIds: ["a"],
        direction: NORMAL,
      }),
    ).rejects.toThrow("componentIds only applies to models");
    expect(hybridViewerStore.lookAt).not.toHaveBeenCalled();
  });

  test("look_at rejects an unknown id", async () => {
    dataStore.item.mockRejectedValue(new Error("Item not found: nope"));

    await expect(
      runControllerCommand("look-at-view", { id: "nope", direction: NORMAL }),
    ).rejects.toThrow('No data with id "nope"');
  });

  test("look_at returns the final camera once the remote viewer has it", async () => {
    const movingWhenSynced: boolean[] = [];
    hybridViewerStore.remoteCameraSynced.mockImplementation(async () => {
      movingWhenSynced.push(hybridViewerStore.is_moving);
      await Promise.resolve();
    });
    hybridViewerStore.lookAt.mockImplementation(async () => {
      await Promise.resolve();
      hybridViewerStore.is_moving = true;
      setTimeout(() => {
        hybridViewerStore.camera_options = FINAL_CAMERA_OPTIONS;
        hybridViewerStore.is_moving = false;
      }, ANIMATION_MS);
    });

    const result = await runControllerCommand("look-at-view", {
      center: CENTER,
      direction: NORMAL,
    });

    expect(result).toStrictEqual({
      camera: {
        position: FINAL_CAMERA_OPTIONS.position,
        focalPoint: CENTER,
        viewUp: NORTH,
        viewAngle: VIEW_ANGLE,
        distance: FINAL_CAMERA_OPTIONS.distance,
      },
    });
    expect(movingWhenSynced).toStrictEqual([false]);
    expect(hybridViewerStore.remoteRender).toHaveBeenCalledTimes(ONCE);

    expectRouteResponse("view/look_at", result);
  });

  test("look_at waits for a running camera animation to end", async () => {
    const movingWhenCalled: boolean[] = [];
    hybridViewerStore.lookAt.mockImplementation(async () => {
      movingWhenCalled.push(hybridViewerStore.is_moving);
      await Promise.resolve();
    });
    hybridViewerStore.is_moving = true;
    setTimeout(() => {
      hybridViewerStore.is_moving = false;
    }, ANIMATION_MS);

    await runControllerCommand("look-at-view", { center: CENTER, direction: NORMAL });

    expect(movingWhenCalled).toStrictEqual([false]);
  });
});
