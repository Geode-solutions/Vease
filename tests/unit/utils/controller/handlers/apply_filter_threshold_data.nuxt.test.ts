import {
  DEPTH,
  DEPTH_ON,
  DEPTH_UP_TO,
  MESH,
  OTHER,
  OTHER_DEPTH_MAX,
} from "@vease_tests/utils/filter_fixtures";
import {
  IMAGES,
  hybridViewerStore,
  request,
  setupFilterStores,
} from "@vease_tests/utils/filter_stores";
import { beforeEach, describe, expect, test, vi } from "vitest";
import {
  depthOnMeshOnly,
  depthOnPolygonsOfMeshAndVerticesOfOther,
  depthUpToPerData,
} from "@vease_tests/utils/request_answers";
import type {
  getBackStore,
  getDataStyleStore,
  getHybridViewerStore,
} from "@vease/utils/external_stores";
import { expectRouteResponse } from "@vease_tests/utils/route_response";
import { runControllerCommand } from "@vease_tests/utils/controller_command";
import type { useDataStore } from "@ogw_front/stores/data";

vi.setConfig({ testTimeout: 10_000 });

vi.mock(import("@ogw_front/stores/data"), () => ({
  useDataStore: vi.fn<typeof useDataStore>(),
}));

vi.mock(import("@vease/utils/external_stores"), () => ({
  getBackStore: vi.fn<typeof getBackStore>(),
  getDataStyleStore: vi.fn<typeof getDataStyleStore>(),
  getHybridViewerStore: vi.fn<typeof getHybridViewerStore>(),
}));

const CUSTOM_MIN = 2;
const CUSTOM_MAX = 4;

describe("the filter controller handlers", () => {
  beforeEach(() => {
    setupFilterStores();
  });

  test("thresholds several data over the range they span together", async () => {
    request.mockImplementation(depthUpToPerData(DEPTH, DEPTH_UP_TO));

    await expect(
      runControllerCommand("apply-threshold", {
        ids: [MESH.data_id, OTHER.data_id],
        attribute: "depth",
      }),
    ).resolves.toMatchObject({ minimum: 0, maximum: OTHER_DEPTH_MAX });
    expect(hybridViewerStore.setThreshold).toHaveBeenCalledWith(
      [MESH.data_id, OTHER.data_id],
      [expect.objectContaining({ minimum: 0, maximum: OTHER_DEPTH_MAX })],
    );
  });

  test("threshold rejects an id that lacks the attribute", async () => {
    request.mockImplementation(depthOnMeshOnly(DEPTH, MESH.data_id));

    await expect(
      runControllerCommand("apply-threshold", {
        ids: [MESH.data_id, OTHER.data_id],
        attribute: "depth",
      }),
    ).rejects.toThrow(`Attribute "depth" not found on "${OTHER.name}"`);
    expect(hybridViewerStore.setThreshold).not.toHaveBeenCalled();
  });

  test.each(IMAGES)("threshold rejects the image $name, which has no attributes", async (image) => {
    await expect(
      runControllerCommand("apply-threshold", {
        ids: [MESH.data_id, image.data_id],
        attribute: "depth",
      }),
    ).rejects.toThrow(`"${image.name}" is an image: images have no attributes`);
    expect(request.mock.calls.map(([{ params }]) => params?.id)).not.toContain(image.data_id);
    expect(hybridViewerStore.setThreshold).not.toHaveBeenCalled();
  });

  test("threshold rejects data holding the attribute on points and on cells", async () => {
    request.mockImplementation(depthOnPolygonsOfMeshAndVerticesOfOther(DEPTH, DEPTH_ON));

    await expect(
      runControllerCommand("apply-threshold", {
        ids: [MESH.data_id, OTHER.data_id],
        attribute: "depth",
      }),
    ).rejects.toThrow('"depth" is on points for some data and on cells for others');
    expect(hybridViewerStore.setThreshold).not.toHaveBeenCalled();
  });

  test("threshold needs an attribute unless removing, and removing clears it", async () => {
    await expect(runControllerCommand("apply-threshold", { ids: [MESH.data_id] })).rejects.toThrow(
      "threshold needs attribute",
    );

    const removed = await runControllerCommand("apply-threshold", {
      ids: [MESH.data_id],
      remove: true,
    });

    expect(hybridViewerStore.setThreshold).toHaveBeenCalledWith([MESH.data_id], []);

    expectRouteResponse("filter/threshold", removed);
  });

  test("threshold needs both minimum and maximum, or neither", async () => {
    await expect(
      runControllerCommand("apply-threshold", {
        ids: [MESH.data_id],
        attribute: "depth",
        minimum: 1,
      }),
    ).rejects.toThrow("Give both minimum and maximum");
  });

  test("threshold rejects a minimum greater than the maximum", async () => {
    await expect(
      runControllerCommand("apply-threshold", {
        ids: [MESH.data_id],
        attribute: "depth",
        minimum: CUSTOM_MAX,
        maximum: CUSTOM_MIN,
      }),
    ).rejects.toThrow(`minimum (${CUSTOM_MAX}) is greater than maximum (${CUSTOM_MIN})`);
    expect(hybridViewerStore.setThreshold).not.toHaveBeenCalled();
  });
});
