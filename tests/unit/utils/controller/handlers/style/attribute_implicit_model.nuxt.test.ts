import {
  DEPTH,
  MODEL,
  answerAttributes,
  answerComponents,
  colorOne,
  createStores,
  setupStores,
  styleSetter,
} from "@vease_tests/unit/utils/controller/handlers/style/fixtures";
import type { DataItem, useDataStore } from "@ogw_front/stores/data";
import { beforeEach, describe, expect, test, vi } from "vitest";
import type {
  getBackStore,
  getDataStyleStore,
  getHybridViewerStore,
} from "@vease/utils/external_stores";
import type { GeodeObjectType } from "@geode/opengeodeweb-microservice/data_types";
import back_schemas from "@geode/opengeodeweb-back/opengeodeweb_back_schemas.json";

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
const SURFACE_VERTEX_COMMAND = "style/model/surfaces/vertex/attribute";
const IMPLICIT_MAX = 6;
const IMPLICIT_ATTRIBUTE = {
  attribute_name: "geode_implicit_attribute",
  nb_items: 1,
  min_value: -1,
  max_value: IMPLICIT_MAX,
};

function implicitModelItem(geodeObjectType: GeodeObjectType): DataItem {
  return {
    ...MODEL,
    data_id: `model-${geodeObjectType}`,
    name: geodeObjectType,
    geode_object_type: geodeObjectType,
  };
}

describe("implicit model attribute colormap default", () => {
  const stores = createStores();

  function setter(name: string): ReturnType<typeof styleSetter> {
    return styleSetter(stores, name);
  }

  function registerModel(modelItem: DataItem): void {
    stores.dataStore.item.mockResolvedValue(modelItem);
  }

  beforeEach(() => {
    vi.clearAllMocks();
    setupStores(stores);
    answerComponents(stores, { Surface: ["s1", "s2"] });
    answerAttributes(stores, {
      [backSchemas.model_component_vertex_attribute_names.$id]: [IMPLICIT_ATTRIBUTE, DEPTH],
    });
  });

  test.each<GeodeObjectType>(["ImplicitStructuralModel", "ImplicitCrossSection"])(
    "uses the implicit colormap for geode_implicit_attribute on %s",
    async (geodeObjectType) => {
      const modelItem = implicitModelItem(geodeObjectType);
      registerModel(modelItem);

      await expect(
        colorOne(SURFACE_VERTEX_COMMAND, {
          id: modelItem.data_id,
          name: "geode_implicit_attribute",
        }),
      ).resolves.toMatchObject({
        id: modelItem.data_id,
        attribute: "geode_implicit_attribute",
        colormap: "implicit",
      });

      expect(setter("setModelSurfacesRemoteVertexAttribute")).toHaveBeenCalledWith(
        modelItem.data_id,
        ["s1", "s2"],
        {
          name: "geode_implicit_attribute",
          item: 0,
          minimum: -1,
          maximum: IMPLICIT_MAX,
          colorMap: "implicit",
        },
      );
    },
  );

  test("allows overriding the implicit colormap with an explicit colormap", async () => {
    const modelItem = implicitModelItem("ImplicitStructuralModel");
    registerModel(modelItem);

    await expect(
      colorOne(SURFACE_VERTEX_COMMAND, {
        id: modelItem.data_id,
        name: "geode_implicit_attribute",
        colormap: "berlin",
      }),
    ).resolves.toMatchObject({ colormap: "berlin" });
  });

  test("keeps batlow for other attributes on an implicit model", async () => {
    const modelItem = implicitModelItem("ImplicitStructuralModel");
    registerModel(modelItem);

    await expect(
      colorOne(SURFACE_VERTEX_COMMAND, { id: modelItem.data_id, name: "depth" }),
    ).resolves.toMatchObject({ colormap: "batlow" });
  });

  test("keeps batlow for geode_implicit_attribute on a non-implicit model", async () => {
    await expect(
      colorOne(SURFACE_VERTEX_COMMAND, { id: MODEL.data_id, name: "geode_implicit_attribute" }),
    ).resolves.toMatchObject({ colormap: "batlow" });
  });
});
