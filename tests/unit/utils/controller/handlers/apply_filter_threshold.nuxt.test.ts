import { DEPTH, DEPTH_MAX, MESH, VERTEX_SCHEMA_ID } from "@vease_tests/utils/filter_fixtures";
import { beforeEach, describe, expect, test, vi } from "vitest";
import type {
  getBackStore,
  getDataStyleStore,
  getHybridViewerStore,
} from "@vease/utils/external_stores";
import { hybridViewerStore, request, setupFilterStores } from "@vease_tests/utils/filter_stores";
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

  test("thresholds with the attribute range by default", async () => {
    const result = await runControllerCommand("apply-threshold", {
      ids: [MESH.data_id],
      attribute: "depth",
    });

    expect(result).toStrictEqual({
      ids: [MESH.data_id],
      attribute: "depth",
      location: "polygon",
      item: 0,
      minimum: 0,
      maximum: DEPTH_MAX,
    });

    expectRouteResponse("filter/threshold", result);

    expect(hybridViewerStore.setThreshold).toHaveBeenCalledWith(
      [MESH.data_id],
      [
        {
          name: "depth",
          location: "cell",
          item: 0,
          minimum: 0,
          maximum: DEPTH_MAX,
        },
      ],
    );
  });

  test("thresholds a vertex attribute with the given range", async () => {
    request.mockResolvedValue({ attributes: [DEPTH] });

    await runControllerCommand("apply-threshold", {
      ids: [MESH.data_id],
      attribute: "depth",
      location: "point",
      minimum: CUSTOM_MIN,
      maximum: CUSTOM_MAX,
    });

    expect(hybridViewerStore.setThreshold).toHaveBeenCalledWith(
      [MESH.data_id],
      [
        {
          name: "depth",
          location: "point",
          item: 0,
          minimum: CUSTOM_MIN,
          maximum: CUSTOM_MAX,
        },
      ],
    );
  });

  test.each(["vertex", "point"])(
    "thresholds a vertex attribute on points with location %s",
    async (location) => {
      request.mockResolvedValue({ attributes: [DEPTH] });

      await expect(
        runControllerCommand("apply-threshold", {
          ids: [MESH.data_id],
          attribute: "depth",
          location,
        }),
      ).resolves.toMatchObject({ location: "vertex" });
      expect(hybridViewerStore.setThreshold).toHaveBeenCalledWith(
        [MESH.data_id],
        [expect.objectContaining({ location: "point" })],
      );
    },
  );

  test("thresholds a polygon attribute on cells with location polygon", async () => {
    request.mockResolvedValue({ attributes: [DEPTH] });

    await expect(
      runControllerCommand("apply-threshold", {
        ids: [MESH.data_id],
        attribute: "depth",
        location: "polygon",
      }),
    ).resolves.toMatchObject({ location: "polygon" });
    expect(hybridViewerStore.setThreshold).toHaveBeenCalledWith(
      [MESH.data_id],
      [expect.objectContaining({ location: "cell" })],
    );
  });

  test("a cell threshold does not match a vertex attribute", async () => {
    request.mockImplementation(async ({ schema }) => {
      await Promise.resolve();
      return { attributes: [DEPTH].filter(() => schema.$id === VERTEX_SCHEMA_ID) };
    });

    await expect(
      runControllerCommand("apply-threshold", {
        ids: [MESH.data_id],
        attribute: "depth",
        location: "cell",
      }),
    ).rejects.toThrow('Attribute "depth" not found');
  });

  test("thresholds a time series on its first step array", async () => {
    await runControllerCommand("apply-threshold", { ids: [MESH.data_id], attribute: "pressure" });

    expect(hybridViewerStore.setThreshold).toHaveBeenCalledWith(
      [MESH.data_id],
      [expect.objectContaining({ name: "pressure@0" })],
    );
  });
});
