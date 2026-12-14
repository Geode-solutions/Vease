import {
  DEPTH,
  HEIGHT,
  MESH,
  getStyle,
  request,
  setupAttributeLookup,
} from "@vease_tests/utils/attribute_lookup_fixtures";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { type getBackStore, getDataStyleStore } from "@vease/utils/external_stores";
import { ControllerError } from "@vease/utils/controller/errors";
import { answerAttributes } from "@vease_tests/utils/request_answers";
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

  test("finds a polygon attribute on a surface mesh", async () => {
    answerAttributes(request, { [backSchemas.polygon_attribute_names.$id]: [DEPTH] });

    await expect(
      findAttribute({ id: MESH.data_id, name: "depth" }, "viewer_1"),
    ).resolves.toStrictEqual({
      target: "polygons",
      kind: "polygon",
      attribute: DEPTH,
    });
    expect(getDataStyleStore).toHaveBeenCalledWith("viewer_1");
  });

  test("prefers the requested target", async () => {
    answerAttributes(request, {
      [backSchemas.vertex_attribute_names.$id]: [DEPTH],
      [backSchemas.polygon_attribute_names.$id]: [DEPTH],
    });

    await expect(
      findAttribute({ id: MESH.data_id, name: "depth", target: "points" }, "viewer_1"),
    ).resolves.toStrictEqual({ target: "points", kind: "vertex", attribute: DEPTH });
  });

  test("prefers the highest-dimension target when none is given", async () => {
    answerAttributes(request, { [backSchemas.vertex_attribute_names.$id]: [DEPTH] });

    await expect(
      findAttribute({ id: MESH.data_id, name: "depth" }, "viewer_1"),
    ).resolves.toStrictEqual({
      target: "polygons",
      kind: "vertex",
      attribute: DEPTH,
    });
  });

  test("filters by location", async () => {
    answerAttributes(request, {
      [backSchemas.vertex_attribute_names.$id]: [DEPTH],
      [backSchemas.polygon_attribute_names.$id]: [DEPTH],
    });

    await expect(
      findAttribute({ id: MESH.data_id, name: "depth", location: "vertex" }, "viewer_1"),
    ).resolves.toStrictEqual({ target: "polygons", kind: "vertex", attribute: DEPTH });
  });

  test("lists the available attributes when not found", async () => {
    getStyle.mockReturnValue({ visibility: true, points: {}, polygons: {} });
    answerAttributes(request, {
      [backSchemas.vertex_attribute_names.$id]: [HEIGHT],
      [backSchemas.polygon_attribute_names.$id]: [DEPTH],
    });

    const found = findAttribute({ id: MESH.data_id, name: "pressure" }, "viewer_1");

    await expect(found).rejects.toBeInstanceOf(ControllerError);
    await expect(found).rejects.toThrow(
      'Attribute "pressure" not found on "surface". Available: polygons/polygon: depth; ' +
        "polygons/vertex: height",
    );
  });

  test("rejects a target the mesh does not have", async () => {
    await expect(
      findAttribute({ id: MESH.data_id, name: "depth", target: "blocks" }, "viewer_1"),
    ).rejects.toThrow('"blocks" is not available on "surface"; available: points, edges, polygons');
  });
});
