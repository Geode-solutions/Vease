import {
  DEPTH,
  IMAGES,
  MESH,
  MODEL,
  getMeshComponentGeodeIds,
  getStyle,
  item,
  request,
  setupAttributeLookup,
} from "@vease_tests/utils/attribute_lookup_fixtures";
import { answerAttributes, answerComponents } from "@vease_tests/utils/request_answers";
import { beforeEach, describe, expect, test, vi } from "vitest";
import type { getBackStore, getDataStyleStore } from "@vease/utils/external_stores";
import { ControllerError } from "@vease/utils/controller/errors";
import back_schemas from "@geode/opengeodeweb-back/opengeodeweb_back_schemas.json";
import { findAttribute } from "@vease/utils/controller/attributes";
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

describe("the controller attribute lookup", () => {
  beforeEach(() => {
    setupAttributeLookup();
  });

  test("searches every component of the model target with components", async () => {
    item.mockResolvedValue(MODEL);
    answerComponents(getMeshComponentGeodeIds, { Surface: ["s1", "s2"] });
    answerAttributes(request, {
      [backSchemas.model_component_polygon_attribute_names.$id]: [DEPTH],
    });

    await expect(
      findAttribute({ id: MODEL.data_id, name: "depth" }, "viewer_1"),
    ).resolves.toStrictEqual({
      target: "surfaces",
      kind: "polygon",
      attribute: DEPTH,
      componentIds: ["s1", "s2"],
    });
    expect(request).toHaveBeenCalledWith({
      schema: backSchemas.model_component_polygon_attribute_names,
      params: { id: MODEL.data_id, component_ids: ["s1", "s2"] },
    });
  });

  test("uses the given model components", async () => {
    item.mockResolvedValue(MODEL);
    answerComponents(getMeshComponentGeodeIds, { Block: ["b1", "b2"] });
    answerAttributes(request, {
      [backSchemas.model_component_polyhedron_attribute_names.$id]: [DEPTH],
    });

    await expect(
      findAttribute(
        { id: MODEL.data_id, name: "depth", target: "blocks", componentIds: ["b2"] },
        "viewer_1",
      ),
    ).resolves.toStrictEqual({
      target: "blocks",
      kind: "polyhedron",
      attribute: DEPTH,
      componentIds: ["b2"],
    });
    expect(request).toHaveBeenCalledWith({
      schema: backSchemas.model_component_polyhedron_attribute_names,
      params: { id: MODEL.data_id, component_ids: ["b2"] },
    });
  });

  test("rejects component ids that are not of the target type", async () => {
    item.mockResolvedValue(MODEL);
    answerComponents(getMeshComponentGeodeIds, { Block: ["b1", "b2"] });

    await expect(
      findAttribute(
        {
          id: MODEL.data_id,
          name: "depth",
          target: "blocks",
          componentIds: ["b2", "s1"],
        },
        "viewer_1",
      ),
    ).rejects.toThrow('"brep" has no blocks with geode id s1');
    expect(request).not.toHaveBeenCalled();
  });

  test("rejects a model target without components", async () => {
    item.mockResolvedValue(MODEL);
    getMeshComponentGeodeIds.mockResolvedValue([]);

    await expect(
      findAttribute({ id: MODEL.data_id, name: "depth", target: "blocks" }, "viewer_1"),
    ).rejects.toThrow('"brep" has no blocks');
  });

  test("rejects componentIds without a model target", async () => {
    item.mockResolvedValue(MODEL);

    await expect(
      findAttribute({ id: MODEL.data_id, name: "depth", componentIds: ["s1"] }, "viewer_1"),
    ).rejects.toThrow("componentIds needs a target");
  });

  test("rejects componentIds on a mesh", async () => {
    await expect(
      findAttribute(
        { id: MESH.data_id, name: "depth", target: "polygons", componentIds: ["s1"] },
        "viewer_1",
      ),
    ).rejects.toThrow("componentIds only applies to model");
  });

  test.each(IMAGES)(
    "finds no attribute on the image $name, without asking the back",
    async (image) => {
      item.mockResolvedValue(image);
      getStyle.mockReturnValue({ visibility: true, opacity: 1, cells: {}, points: {} });

      const found = findAttribute({ id: image.data_id, name: "depth" }, "viewer_1");

      await expect(found).rejects.toBeInstanceOf(ControllerError);
      await expect(found).rejects.toThrow(`"${image.name}" is an image: images have no attributes`);
      expect(request).not.toHaveBeenCalled();
    },
  );
});
