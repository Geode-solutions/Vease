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
import { expectRouteResponse } from "@vease_tests/utils/route_response";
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

// Every mesh attribute route, on a mesh type whose elements carry attributes of its location
const MESH_ATTRIBUTE_CASES = [
  { element: "points", kind: "vertex", type: "PointSet3D" },
  { element: "edges", kind: "edge", type: "EdgedCurve3D" },
  { element: "edges", kind: "vertex", type: "EdgedCurve3D" },
  { element: "cells", kind: "cell", type: "RegularGrid2D" },
  { element: "cells", kind: "vertex", type: "RegularGrid2D" },
  { element: "polygons", kind: "polygon", type: "PolygonalSurface3D" },
  { element: "polygons", kind: "vertex", type: "PolygonalSurface3D" },
  { element: "polyhedra", kind: "polyhedron", type: "TetrahedralSolid3D" },
  { element: "polyhedra", kind: "vertex", type: "TetrahedralSolid3D" },
] as const;

const SCHEMA_IDS: Record<(typeof MESH_ATTRIBUTE_CASES)[number]["kind"], string> = {
  vertex: backSchemas.vertex_attribute_names.$id,
  edge: backSchemas.edge_attribute_names.$id,
  cell: backSchemas.cell_attribute_names.$id,
  polygon: backSchemas.polygon_attribute_names.$id,
  polyhedron: backSchemas.polyhedron_attribute_names.$id,
};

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

  test.each(MESH_ATTRIBUTE_CASES)(
    "style/mesh/$element/$kind/attribute colors a $type by attribute",
    async ({ element, kind, type }) => {
      const command = `style/mesh/${element}/${kind}/attribute`;
      stores.dataStore.item.mockResolvedValue({ ...MESH, geode_object_type: type });
      styleSetter(stores, "getStyle").mockReturnValue({ visibility: true, [element]: {} });
      answerAttributes(stores, { [SCHEMA_IDS[kind]]: [DEPTH] });

      const result = await runCommand(command, { ids: [MESH.data_id], name: "depth" });

      expect(result).toStrictEqual({
        ids: [MESH.data_id],
        attributes: [
          {
            id: MESH.data_id,
            target: element,
            location: kind,
            attribute: "depth",
            item: 0,
            colormap: "batlow",
            minimum: 0,
            maximum: DEPTH_MAX,
          },
        ],
      });

      expectRouteResponse(command, result);
    },
  );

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
