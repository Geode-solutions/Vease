import {
  BOUNDARY,
  FAULTS,
  IMAGE_3D,
  IMAGE_CASES,
  MESH,
  MODEL,
  MODEL_COMPONENTS,
  fetchAllCollectionComponents,
  getAllMeshComponents,
  getStyle,
  item,
  request,
  setupDataDetailsStores,
} from "@vease_tests/utils/data_details_fixtures";
import { answerAttributes, requestedSchemaIds } from "@vease_tests/utils/request_answers";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { expectRouteResponse, fakeGeodeId } from "@vease_tests/utils/route_response";
import type { getBackStore, getDataStyleStore } from "@vease/utils/external_stores";
import { ControllerError } from "@vease/utils/controller/errors";
import back_schemas from "@geode/opengeodeweb-back/opengeodeweb_back_schemas.json";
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

  test("lists model components grouped by type", async () => {
    item.mockResolvedValue(MODEL);
    getStyle.mockReturnValue({ data_id: MODEL.data_id });
    getAllMeshComponents.mockResolvedValue(MODEL_COMPONENTS);
    answerAttributes(request, {
      [backSchemas.model_component_polygon_attribute_names.$id]: [
        {
          attribute_name: "thickness",
          nb_items: 1,
          min_value: 1,
          max_value: 2,
          time_steps: [0, 1],
        },
      ],
    });

    const details = await controllerHandlers["data-details"]?.({ id: MODEL.data_id });

    expect(details).toMatchObject({
      targets: ["points", "edges", "corners", "surfaces"],
      components: [
        { geode_id: fakeGeodeId("c1"), name: "Corner 1", type: "Corner" },
        { geode_id: fakeGeodeId("s1"), name: "Top", type: "Surface" },
        { geode_id: fakeGeodeId("s2"), name: "Bottom", type: "Surface" },
      ],
      attributes: [
        {
          target: "surfaces",
          location: "polygon",
          name: "thickness",
          nb_items: 1,
          min: 1,
          max: 2,
          time_steps: [0, 1],
        },
      ],
    });
    expect(request).toHaveBeenCalledWith({
      schema: backSchemas.model_component_polygon_attribute_names,
      params: { id: MODEL.data_id, component_ids: [fakeGeodeId("s1"), fakeGeodeId("s2")] },
    });
    expect(request).toHaveBeenCalledWith({
      schema: backSchemas.model_component_vertex_attribute_names,
      params: { id: MODEL.data_id, component_ids: [fakeGeodeId("c1")] },
    });

    expectRouteResponse("data/details", details);
  });

  test.each(IMAGE_CASES)(
    "describes the image $image.name with its dimension and no attributes",
    async ({ image, dimension }) => {
      const style = { data_id: image.data_id, visibility: true, opacity: 1 };
      item.mockResolvedValue(image);
      getStyle.mockReturnValue(style);

      const details = await controllerHandlers["data-details"]?.({ id: image.data_id });

      expect(details).toStrictEqual({
        id: image.data_id,
        name: image.name,
        geode_object_type: image.geode_object_type,
        viewer_object_type: "image",
        dimension,
        targets: [],
        attributes: [],
        style,
      });
      expect(request).not.toHaveBeenCalled();
      expect(getAllMeshComponents).not.toHaveBeenCalled();

      expectRouteResponse("data/details", details);
    },
  );

  test("never asks the back for the attributes of an image, whatever its style", async () => {
    item.mockResolvedValue(IMAGE_3D);
    getStyle.mockReturnValue({
      data_id: IMAGE_3D.data_id,
      visibility: true,
      cells: {},
      points: {},
    });

    const details = await controllerHandlers["data-details"]?.({ id: IMAGE_3D.data_id });

    expect(details).toMatchObject({ dimension: 3, targets: [], attributes: [] });
    expect(request).not.toHaveBeenCalled();
  });

  test("lists collection components after the mesh components, with their items", async () => {
    item.mockResolvedValue(MODEL);
    getStyle.mockReturnValue({ data_id: MODEL.data_id });
    // The store lists the collection components with the mesh components, without their items
    getAllMeshComponents.mockResolvedValue([
      ...MODEL_COMPONENTS,
      {
        id: fakeGeodeId("b1"),
        geode_id: fakeGeodeId("b1"),
        title: "Top boundary",
        category: "ModelBoundary",
        block_id: 9,
        is_active: true,
      },
    ]);
    fetchAllCollectionComponents.mockResolvedValue({
      SurfaceCollection: [FAULTS],
      ModelBoundary: [BOUNDARY],
    });
    answerAttributes(request, {});

    const details = await controllerHandlers["data-details"]?.({ id: MODEL.data_id });

    expect(details).toMatchObject({
      components: [
        { geode_id: fakeGeodeId("c1"), name: "Corner 1", type: "Corner", style: {} },
        { geode_id: fakeGeodeId("s1"), name: "Top", type: "Surface", style: {} },
        { geode_id: fakeGeodeId("s2"), name: "Bottom", type: "Surface", style: {} },
        {
          geode_id: fakeGeodeId("f1"),
          name: "Faults",
          type: "SurfaceCollection",
          items: [fakeGeodeId("s1")],
        },
        {
          geode_id: fakeGeodeId("b1"),
          name: "Top boundary",
          type: "ModelBoundary",
          items: [fakeGeodeId("s2"), fakeGeodeId("c1")],
        },
      ],
    });
    expect(details).not.toHaveProperty("collections");
    expect(fetchAllCollectionComponents).toHaveBeenCalledWith(MODEL.data_id);

    expectRouteResponse("data/details", details);
  });

  test("lists no component for a model without any, and none for a mesh", async () => {
    item.mockResolvedValue(MODEL);
    getStyle.mockReturnValue({ data_id: MODEL.data_id });
    getAllMeshComponents.mockResolvedValue([]);
    answerAttributes(request, {});
    const model = await controllerHandlers["data-details"]?.({ id: MODEL.data_id });
    item.mockResolvedValue(MESH);
    getStyle.mockReturnValue({ data_id: MESH.data_id });

    const mesh = await controllerHandlers["data-details"]?.({ id: MESH.data_id });

    expect(model).toMatchObject({ components: [] });
    expect(mesh).not.toHaveProperty("components");

    expectRouteResponse("data/details", model);
    expectRouteResponse("data/details", mesh);
  });

  test("describes a model without reading mesh attributes", async () => {
    item.mockResolvedValue(MODEL);
    getStyle.mockReturnValue({ data_id: MODEL.data_id, points: {}, edges: {} });
    getAllMeshComponents.mockResolvedValue([]);
    answerAttributes(request, {});

    await controllerHandlers["data-details"]?.({ id: MODEL.data_id });

    expect(requestedSchemaIds(request)).toStrictEqual([]);
  });

  test("throws a ControllerError for an unknown id", async () => {
    item.mockRejectedValue(new Error("Item not found: missing"));

    const details = controllerHandlers["data-details"]?.({ id: "missing" });

    await expect(details).rejects.toBeInstanceOf(ControllerError);
    await expect(details).rejects.toThrow("vease://data");
  });

  test("rethrows data store failures other than a missing item", async () => {
    const failure = new Error("database closed");
    item.mockRejectedValue(failure);

    await expect(controllerHandlers["data-details"]?.({ id: MESH.data_id })).rejects.toBe(failure);
  });
});
