import {
  DEPTH,
  MESH,
  MODEL,
  PRESSURE,
  TIME_STEP,
  TIME_STEP_INDEX,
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
const VERTEX_COMMAND = "style/mesh/polygons/vertex/attribute";
const VELOCITY_ITEMS = 3;
const VELOCITY_Y_MIN = -2;
const VELOCITY_Y_MAX = 5;
const CUSTOM_MIN = -1;
const CUSTOM_MAX = 4;
const LAST_TIME_STEP_INDEX = 2;
const MISSING_TIME_STEP = 2;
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

  test("defaults the range to the range of the item", async () => {
    await colorOne(POLYGON_COMMAND, { id: MESH.data_id, name: "velocity", item: 1 });

    expect(styleSetter(stores, "setMeshPolygonsRemotePolygonAttribute")).toHaveBeenCalledWith(
      MESH.data_id,
      expect.objectContaining({ minimum: VELOCITY_Y_MIN, maximum: VELOCITY_Y_MAX }),
    );
  });

  test.each([
    { params: { name: "velocity", item: VELOCITY_ITEMS }, error: "nb_items 3" },
    {
      params: { name: "depth", colormap: "rainbowish" },
      error: 'Unknown colormap "rainbowish"; read vease://colormaps',
    },
    {
      params: { name: "depth", minimum: CUSTOM_MAX, maximum: CUSTOM_MIN },
      error: "minimum (4) is greater than maximum (-1)",
    },
    { params: { name: "depth", minimum: CUSTOM_MIN }, error: "Give both minimum and maximum" },
    { params: { name: "pressure", timeStep: MISSING_TIME_STEP }, error: "available: 0, 0.5, 1" },
    {
      params: { name: "missing" },
      error: 'Attribute "missing" not found on "surface". Available: polygons/polygon: depth',
    },
  ])("rejects $error", async ({ params, error }) => {
    await expect(colorOne(POLYGON_COMMAND, { id: MESH.data_id, ...params })).rejects.toThrow(error);
    expect(styleSetter(stores, "setMeshPolygonsRemotePolygonAttribute")).not.toHaveBeenCalled();
    expect(stores.hybridViewerStore.remoteRender).not.toHaveBeenCalled();
  });

  test("keeps the stored step of a time series without timeStep", async () => {
    styleSetter(stores, "meshPolygonsRemotePolygonAttributeTimeStep").mockReturnValue(
      LAST_TIME_STEP_INDEX,
    );

    await expect(
      colorOne(POLYGON_COMMAND, { id: MESH.data_id, name: "pressure" }),
    ).resolves.toMatchObject({ timeStep: 1 });
    expect(
      styleSetter(stores, "setMeshPolygonsRemotePolygonAttributeTimeStep"),
    ).toHaveBeenCalledWith(MESH.data_id, LAST_TIME_STEP_INDEX);
  });

  test("shows the first step of a time series without a valid stored step", async () => {
    styleSetter(stores, "meshPolygonsRemotePolygonAttributeTimeStep").mockReturnValue(
      VELOCITY_ITEMS,
    );

    await expect(
      colorOne(POLYGON_COMMAND, { id: MESH.data_id, name: "pressure" }),
    ).resolves.toMatchObject({ timeStep: 0 });
    expect(
      styleSetter(stores, "setMeshPolygonsRemotePolygonAttributeTimeStep"),
    ).toHaveBeenCalledWith(MESH.data_id, 0);
  });

  test("applies a time step that exists", async () => {
    const result = await runCommand(POLYGON_COMMAND, {
      ids: [MESH.data_id],
      name: "pressure",
      timeStep: TIME_STEP,
    });

    expect(result).toMatchObject({ attributes: [{ timeStep: TIME_STEP }] });

    expectRouteResponse(POLYGON_COMMAND, result);

    expect(
      styleSetter(stores, "setMeshPolygonsRemotePolygonAttributeTimeStep"),
    ).toHaveBeenCalledWith(MESH.data_id, TIME_STEP_INDEX);
    expect(
      styleSetter(stores, "setMeshPolygonsRemotePolygonAttributeTimeStep"),
    ).toHaveBeenCalledAfter(styleSetter(stores, "setMeshPolygonsRemotePolygonAttribute"));
    expect(styleSetter(stores, "setMeshPolygonsRemoteActiveColoring")).toHaveBeenCalledAfter(
      styleSetter(stores, "setMeshPolygonsRemotePolygonAttributeTimeStep"),
    );
  });

  test("colors mesh polygons by a vertex attribute through the vertex setters", async () => {
    answerAttributes(stores, { [backSchemas.vertex_attribute_names.$id]: [PRESSURE] });

    await colorOne(VERTEX_COMMAND, { id: MESH.data_id, name: "pressure", timeStep: TIME_STEP });

    expect(styleSetter(stores, "setMeshPolygonsRemoteVertexAttribute")).toHaveBeenCalledWith(
      MESH.data_id,
      {
        name: "pressure",
        item: 0,
        minimum: 0,
        maximum: 1,
        colorMap: "batlow",
      },
    );
    expect(
      styleSetter(stores, "setMeshPolygonsRemoteVertexAttributeTimeStep"),
    ).toHaveBeenCalledWith(MESH.data_id, TIME_STEP_INDEX);
    expect(styleSetter(stores, "setMeshPolygonsRemoteActiveColoring")).toHaveBeenCalledWith(
      MESH.data_id,
      "vertex",
    );
  });

  test("looks the attribute up at the location of the command only", async () => {
    await expect(colorOne(VERTEX_COMMAND, { id: MESH.data_id, name: "depth" })).rejects.toThrow(
      'Attribute "depth" not found on "surface". Available: polygons/polygon: depth, velocity, pressure',
    );
    expect(styleSetter(stores, "setMeshPolygonsRemotePolygonAttribute")).not.toHaveBeenCalled();
  });

  test("rejects an element the mesh does not have", async () => {
    await expect(
      colorOne("style/mesh/edges/edge/attribute", { id: MESH.data_id, name: "depth" }),
    ).rejects.toThrow('"edges" is not available on "surface"; available: points, polygons');
  });

  test("rejects componentIds on a mesh", async () => {
    await expect(
      colorOne(POLYGON_COMMAND, { id: MESH.data_id, componentIds: ["s1"], name: "depth" }),
    ).rejects.toThrow("componentIds only applies to model corners, lines, surfaces, blocks");
  });

  test("reports the data of the other viewer type as failed", async () => {
    const result = await runCommand(POLYGON_COMMAND, {
      ids: [MESH.data_id, MODEL.data_id],
      name: "depth",
    });

    expect(result).toMatchObject({
      ids: [MESH.data_id],
      attributes: [{ id: MESH.data_id, attribute: "depth" }],
      failed: [{ id: MODEL.data_id, error: '"brep" is a model; use the style/model routes' }],
    });

    expectRouteResponse(POLYGON_COMMAND, result);
  });
});
