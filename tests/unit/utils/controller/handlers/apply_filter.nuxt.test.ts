import {
  MAX_INDICES,
  hybridViewerStore,
  setupFilterStores,
} from "@vease_tests/utils/filter_stores";
import { MESH, OTHER } from "@vease_tests/utils/filter_fixtures";
import { beforeEach, describe, expect, test, vi } from "vitest";
import {
  type getBackStore,
  type getDataStyleStore,
  getHybridViewerStore,
} from "@vease/utils/external_stores";
import { expectRouteResponse } from "@vease_tests/utils/route_response";
import { runControllerCommand } from "@vease_tests/utils/controller_command";
import type { useDataStore } from "@ogw_front/stores/data";
import { useViewersStore } from "@ogw_front/stores/viewers";

vi.setConfig({ testTimeout: 10_000 });

vi.mock(import("@ogw_front/stores/data"), () => ({
  useDataStore: vi.fn<typeof useDataStore>(),
}));

vi.mock(import("@vease/utils/external_stores"), () => ({
  getBackStore: vi.fn<typeof getBackStore>(),
  getDataStyleStore: vi.fn<typeof getDataStyleStore>(),
  getHybridViewerStore: vi.fn<typeof getHybridViewerStore>(),
}));

const EXPLODE_FACTOR = 0.5;
const DEFAULT_EXPLODE_FACTOR = 0.2;
const SHRINK_FACTOR = 0.6;
const ONCE = 1;
const DEFAULT_SHRINK_FACTOR = 0.8;

const PLANES = [{ origin: [0, 0, 0], normal: [0, 0, 1] }];

describe("the filter controller handlers", () => {
  beforeEach(() => {
    setupFilterStores();
  });

  test("shrinks with the default factor", async () => {
    const result = await runControllerCommand("apply-shrink", { ids: [MESH.data_id] });

    expect(result).toStrictEqual({ ids: [MESH.data_id], factor: DEFAULT_SHRINK_FACTOR });

    expectRouteResponse("filter/shrink", result);

    expect(hybridViewerStore.setShrink).toHaveBeenCalledWith([MESH.data_id], DEFAULT_SHRINK_FACTOR);
    expect(hybridViewerStore.remoteRender).not.toHaveBeenCalled();
  });

  test("shrinks in the named viewer only", async () => {
    useViewersStore().viewers = [
      { id: "viewer_1", name: "Viewer 1", view_id: "view_1" },
      { id: "viewer_2", name: "Viewer 2", view_id: "view_2" },
    ];

    await runControllerCommand("apply-shrink", { ids: [MESH.data_id], viewerId: "viewer_2" });

    expect(getHybridViewerStore).toHaveBeenCalledWith("viewer_2");
    expect(getHybridViewerStore).not.toHaveBeenCalledWith("viewer_1");
    expect(hybridViewerStore.setShrink).toHaveBeenCalledTimes(ONCE);
  });

  test("shrinks several data with the given factor", async () => {
    await runControllerCommand("apply-shrink", {
      ids: [MESH.data_id, OTHER.data_id],
      factor: SHRINK_FACTOR,
    });

    expect(hybridViewerStore.setShrink).toHaveBeenCalledWith(
      [MESH.data_id, OTHER.data_id],
      SHRINK_FACTOR,
    );
  });

  test("removing a shrink restores factor 1", async () => {
    await runControllerCommand("apply-shrink", { ids: [MESH.data_id], remove: true });

    expect(hybridViewerStore.setShrink).toHaveBeenCalledWith([MESH.data_id], 1);
  });

  test("explodes with the default factor, or restores 0 when removing", async () => {
    const exploded = await runControllerCommand("apply-explode", { ids: [MESH.data_id] });
    const removed = await runControllerCommand("apply-explode", {
      ids: [MESH.data_id],
      remove: true,
    });
    await runControllerCommand("apply-explode", { ids: [MESH.data_id], factor: EXPLODE_FACTOR });

    expect(hybridViewerStore.setExplode).toHaveBeenNthCalledWith(
      1,
      [MESH.data_id],
      DEFAULT_EXPLODE_FACTOR,
    );
    expect(hybridViewerStore.setExplode).toHaveBeenNthCalledWith(2, [MESH.data_id], 0);
    expect(hybridViewerStore.setExplode).toHaveBeenNthCalledWith(3, [MESH.data_id], EXPLODE_FACTOR);

    expectRouteResponse("filter/explode", exploded);
    expectRouteResponse("filter/explode", removed);
  });

  test("slices and reports the maximum indices", async () => {
    const slices = [{ axis: 2, index: 1 }];

    const result = await runControllerCommand("apply-slice", { ids: [MESH.data_id], slices });

    expect(result).toStrictEqual({ ids: [MESH.data_id], maxIndices: MAX_INDICES });

    expectRouteResponse("filter/slice", result);

    expect(hybridViewerStore.setSlice).toHaveBeenCalledWith([MESH.data_id], slices);
  });

  test("slices need slices unless removing", async () => {
    await expect(runControllerCommand("apply-slice", { ids: [MESH.data_id] })).rejects.toThrow(
      "slice needs slices",
    );
    expect(hybridViewerStore.setSlice).not.toHaveBeenCalled();

    await runControllerCommand("apply-slice", { ids: [MESH.data_id], remove: true });

    expect(hybridViewerStore.setSlice).toHaveBeenCalledWith([MESH.data_id], []);
  });

  test("clips with planes, or clears them when removing", async () => {
    const clipped = await runControllerCommand("apply-clip", {
      ids: [MESH.data_id],
      planes: PLANES,
    });
    const removed = await runControllerCommand("apply-clip", { ids: [MESH.data_id], remove: true });

    expect(hybridViewerStore.setClippingPlanes).toHaveBeenNthCalledWith(1, [MESH.data_id], PLANES);
    expect(hybridViewerStore.setClippingPlanes).toHaveBeenNthCalledWith(2, [MESH.data_id], []);

    expectRouteResponse("filter/clip", clipped);
    expectRouteResponse("filter/clip", removed);

    await expect(runControllerCommand("apply-clip", { ids: [MESH.data_id] })).rejects.toThrow(
      "clip needs planes",
    );
  });

  test("rejects an unknown id", async () => {
    await expect(
      runControllerCommand("apply-shrink", { ids: [MESH.data_id, "nope"] }),
    ).rejects.toThrow('No data with id "nope"');
    expect(hybridViewerStore.setShrink).not.toHaveBeenCalled();
  });
});
