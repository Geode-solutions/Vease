import {
  DEPTH_MAX,
  MESH,
  MODEL,
  MODEL_COMPONENTS,
  getAllMeshComponents,
  getComponentStyle,
  getStyle,
  item,
  request,
  setupDataDetailsStores,
} from "@vease_tests/utils/data_details_fixtures";
import { answerAttributes, requestedSchemaIds } from "@vease_tests/utils/request_answers";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { expectRouteResponse, fakeGeodeId } from "@vease_tests/utils/route_response";
import type { getBackStore, getDataStyleStore } from "@vease/utils/external_stores";
import back_schemas from "@geode/opengeodeweb-back/opengeodeweb_back_schemas.json";
import { consola } from "consola";
import { controllerHandlers } from "@vease/utils/controller/index";
import { openViewer } from "@vease_tests/unit/utils/controller/handlers/open_viewer";
import type { useDataStore } from "@ogw_front/stores/data";

vi.setConfig({ testTimeout: 10_000 });

vi.mock(import("@ogw_front/stores/data"), () => ({
  useDataStore: vi.fn<typeof useDataStore>(),
}));

vi.mock(import("@vease/utils/external_stores"), () => ({
  getBackStore: vi.fn<typeof getBackStore>(),
  getDataStyleStore: vi.fn<typeof getDataStyleStore>(),
}));

const backSchemas = back_schemas.opengeodeweb_back;

describe("the data-details controller handler", () => {
  beforeEach(() => {
    setupDataDetailsStores();
    openViewer();
  });

  test("gives each model component its own style, not the defaults of its type", async () => {
    item.mockResolvedValue(MODEL);
    getStyle.mockReturnValue({ data_id: MODEL.data_id, surfaces: { visibility: true } });
    getAllMeshComponents.mockResolvedValue(MODEL_COMPONENTS);
    const hiddenRed = {
      visibility: false,
      coloring: { active: "constant", constant: { red: 215, green: 66, blue: 66, alpha: 1 } },
    };
    // Components are described in order: c1, then s1, then s2 with the default of beforeEach
    getComponentStyle.mockReturnValueOnce({ coloring: {} }).mockReturnValueOnce(hiddenRed);
    answerAttributes(request, {});

    const details = await controllerHandlers["data-details"]?.({ id: MODEL.data_id });

    expect(details).toMatchObject({
      components: [
        { geode_id: fakeGeodeId("c1"), style: {} },
        {
          geode_id: fakeGeodeId("s1"),
          style: { visibility: false, coloring: "constant", color: "#d74242" },
        },
        { geode_id: fakeGeodeId("s2"), style: {} },
      ],
    });
    expect(getComponentStyle).toHaveBeenCalledWith(MODEL.data_id, fakeGeodeId("s1"));

    expectRouteResponse("data/details", details);
  });

  test("describes a mesh with its targets and attributes", async () => {
    const style = { data_id: MESH.data_id, visibility: true, points: { size: 2 }, polygons: {} };
    item.mockResolvedValue(MESH);
    getStyle.mockReturnValue(style);
    answerAttributes(request, {
      [backSchemas.polygon_attribute_names.$id]: [
        { attribute_name: "depth", nb_items: 1, min_value: 0, max_value: DEPTH_MAX },
      ],
    });

    const details = await controllerHandlers["data-details"]?.({ id: MESH.data_id });

    expect(details).toMatchObject({
      id: MESH.data_id,
      name: "surface",
      geode_object_type: "PolygonalSurface3D",
      viewer_object_type: "mesh",
      targets: ["points", "polygons"],
      style,
    });
    expect(details).toHaveProperty("attributes", [
      {
        target: "polygons",
        location: "polygon",
        name: "depth",
        nb_items: 1,
        min: 0,
        max: DEPTH_MAX,
      },
    ]);
    expect(requestedSchemaIds(request).toSorted()).toStrictEqual(
      [backSchemas.vertex_attribute_names.$id, backSchemas.polygon_attribute_names.$id].toSorted(),
    );

    expectRouteResponse("data/details", details);
  });

  test("skips the attribute kinds the mesh type does not have", async () => {
    item.mockResolvedValue(MESH);
    getStyle.mockReturnValue({ data_id: MESH.data_id, points: {}, edges: {}, polygons: {} });
    answerAttributes(request, {});

    const details = await controllerHandlers["data-details"]?.({ id: MESH.data_id });

    expect(details).toHaveProperty("targets", ["points", "edges", "polygons"]);
    expect(requestedSchemaIds(request)).not.toContain(backSchemas.edge_attribute_names.$id);
  });

  test("omits the attribute kinds whose request fails", async () => {
    const warn = vi.spyOn(consola, "warn").mockReturnValue(undefined);
    item.mockResolvedValue(MESH);
    getStyle.mockReturnValue({ data_id: MESH.data_id, polygons: {} });
    // Polygons request their polygon attributes first, then their vertex ones
    request
      .mockRejectedValueOnce(
        Object.assign(new Error("[POST] polygon_attribute_names: 500"), {
          data: { code: 500, name: "Internal Server Error", description: "back unreachable" },
        }),
      )
      .mockResolvedValueOnce({
        attributes: [{ attribute_name: "height", nb_items: 1, min_value: 0, max_value: 1 }],
      });

    const details = await controllerHandlers["data-details"]?.({ id: MESH.data_id });

    expect(details).toHaveProperty("attributes", [
      { target: "polygons", location: "vertex", name: "height", nb_items: 1, min: 0, max: 1 },
    ]);
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining("polygon attributes"),
      "back unreachable",
    );
  });
});
