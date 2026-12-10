import {
  DEPTH,
  DEPTH_MAX,
  MESH,
  ONCE,
  ORANGE,
  ORANGE_HEX,
  OTHER_MESH,
  PRESSURE,
  answerAttributes,
  colorOne,
  createStores,
  runCommand,
  setupStores,
  styleSetter,
} from "@vease_tests/unit/utils/controller/handlers/style/fixtures";
import { beforeEach, describe, expect, test, vi } from "vitest";
import type {
  getBackStore,
  getDataStyleStore,
  getHybridViewerStore,
} from "@vease/utils/external_stores";
import back_schemas from "@geode/opengeodeweb-back/opengeodeweb_back_schemas.json";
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

const backSchemas = back_schemas.opengeodeweb_back;

const POLYGON_COMMAND = "style/mesh/polygons/polygon/attribute";
const VELOCITY_ITEMS = 3;
const VELOCITY_Y_MIN = -2;
const VELOCITY_Y_MAX = 5;
const CUSTOM_MIN = -1;
const CUSTOM_MAX = 4;
const VELOCITY = {
  attribute_name: "velocity",
  nb_items: VELOCITY_ITEMS,
  min_values: [0, VELOCITY_Y_MIN, 0],
  max_values: [1, VELOCITY_Y_MAX, 1],
};

describe("the style/mesh attribute controller commands", () => {
  const stores = createStores();

  beforeEach(() => {
    vi.clearAllMocks();
    setupStores(stores);
    answerAttributes(stores, {
      [backSchemas.polygon_attribute_names.$id]: [DEPTH, VELOCITY, PRESSURE],
    });
  });

  test("colors a mesh by attribute with default range and colormap", async () => {
    await expect(
      colorOne(POLYGON_COMMAND, { id: MESH.data_id, name: "depth" }),
    ).resolves.toStrictEqual({
      id: MESH.data_id,
      target: "polygons",
      location: "polygon",
      attribute: "depth",
      item: 0,
      colormap: "batlow",
      minimum: 0,
      maximum: DEPTH_MAX,
    });
    expect(styleSetter(stores, "setMeshPolygonsRemotePolygonAttribute")).toHaveBeenCalledWith(
      MESH.data_id,
      {
        name: "depth",
        item: 0,
        minimum: 0,
        maximum: DEPTH_MAX,
        colorMap: "batlow",
      },
    );
    expect(styleSetter(stores, "setMeshPolygonsRemoteActiveColoring")).toHaveBeenCalledWith(
      MESH.data_id,
      "polygon",
    );
  });

  test("colors several meshes by the same attribute in one call and renders once", async () => {
    await expect(
      runCommand(POLYGON_COMMAND, { ids: [MESH.data_id, OTHER_MESH.data_id], name: "depth" }),
    ).resolves.toMatchObject({ ids: [MESH.data_id, OTHER_MESH.data_id] });

    expect(styleSetter(stores, "setMeshPolygonsRemotePolygonAttribute")).toHaveBeenCalledWith(
      MESH.data_id,
      expect.objectContaining({ name: "depth" }),
    );
    expect(styleSetter(stores, "setMeshPolygonsRemotePolygonAttribute")).toHaveBeenCalledWith(
      OTHER_MESH.data_id,
      expect.objectContaining({ name: "depth" }),
    );
    expect(stores.hybridViewerStore.remoteRender).toHaveBeenCalledTimes(ONCE);
  });

  test("sets the attribute, then the active coloring, then renders", async () => {
    await colorOne(POLYGON_COMMAND, { id: MESH.data_id, name: "depth" });

    expect(styleSetter(stores, "setMeshPolygonsRemoteActiveColoring")).toHaveBeenCalledAfter(
      styleSetter(stores, "setMeshPolygonsRemotePolygonAttribute"),
    );
    expect(stores.hybridViewerStore.remoteRender).toHaveBeenCalledAfter(
      styleSetter(stores, "setMeshPolygonsRemoteActiveColoring"),
    );
    expect(
      styleSetter(stores, "setMeshPolygonsRemotePolygonAttributeTimeStep"),
    ).not.toHaveBeenCalled();
  });

  test("keeps the current colormap of the attribute by default", async () => {
    styleSetter(stores, "meshPolygonsRemotePolygonAttributeColorMap").mockReturnValue("batlowK");

    await colorOne(POLYGON_COMMAND, { id: MESH.data_id, name: "depth" });

    expect(styleSetter(stores, "setMeshPolygonsRemotePolygonAttribute")).toHaveBeenCalledWith(
      MESH.data_id,
      expect.objectContaining({ colorMap: "batlowK" }),
    );
  });

  test("uses the given range, item, colormap and no-data color", async () => {
    await colorOne(POLYGON_COMMAND, {
      id: MESH.data_id,
      name: "velocity",
      item: 1,
      minimum: CUSTOM_MIN,
      maximum: CUSTOM_MAX,
      colormap: "batlowK",
      noDataColor: ORANGE_HEX,
    });

    expect(styleSetter(stores, "setMeshPolygonsRemotePolygonAttribute")).toHaveBeenCalledWith(
      MESH.data_id,
      {
        name: "velocity",
        item: 1,
        minimum: CUSTOM_MIN,
        maximum: CUSTOM_MAX,
        colorMap: "batlowK",
        no_data_color: ORANGE,
      },
    );
  });
});
