import {
  IMAGE_2D,
  IMAGE_3D,
  MESH,
  MISSING_ERROR,
  MISSING_ID,
  MODEL,
  ONCE,
  ORANGE,
  ORANGE_HEX,
  OTHER_MESH,
  createStores,
  runCommand,
  setupStores,
  styleSetter,
} from "@vease_tests/unit/utils/controller/handlers/style/fixtures";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { checkImage, checkMesh, checkModel } from "@vease/utils/controller/handlers/style/common";
import {
  type getBackStore,
  getDataStyleStore,
  type getHybridViewerStore,
} from "@vease/utils/external_stores";
import { STYLE_COMMANDS } from "@vease/utils/controller/handlers/style/index";
import { controllerHandlers } from "@vease/utils/controller/index";
import { expectRouteResponse } from "@vease_tests/utils/route_response";
import type { useDataStore } from "@ogw_front/stores/data";
import { useViewersStore } from "@ogw_front/stores/viewers";

vi.setConfig({ testTimeout: 10_000 });

vi.mock(import("@ogw_front/stores/data"), () => ({
  useDataStore: vi.fn<typeof useDataStore>(),
}));

vi.mock(import("@vease/utils/external_stores"), () => ({
  getBackStore: vi.fn<typeof getBackStore>(),
  getDataStyleStore: vi.fn<typeof getDataStyleStore>(),
  getHybridViewerStore: vi.fn<typeof getHybridViewerStore>(),
}));

// 2 image, 16 mesh, 16 model and 16 attribute routes
const STYLE_COMMAND_COUNT = 50;

describe("the style commands", () => {
  const stores = createStores();

  beforeEach(() => {
    vi.clearAllMocks();
    setupStores(stores);
  });

  test("registers one controller command per style route", () => {
    expect(Object.keys(STYLE_COMMANDS)).toHaveLength(STYLE_COMMAND_COUNT);
    expect(Object.keys(controllerHandlers)).toStrictEqual(
      expect.arrayContaining(Object.keys(STYLE_COMMANDS)),
    );
    expect(Object.keys(controllerHandlers)).not.toContain("set-style");
    expect(Object.keys(controllerHandlers)).not.toContain("color-by-attribute");
  });

  test("styles every data, then renders once", async () => {
    await expect(
      runCommand("style/mesh/color", {
        ids: [MESH.data_id, OTHER_MESH.data_id],
        color: ORANGE_HEX,
      }),
    ).resolves.toStrictEqual({ ids: [MESH.data_id, OTHER_MESH.data_id] });

    const setMeshColor = styleSetter(stores, "setMeshRemoteColor");

    expect(setMeshColor).toHaveBeenCalledWith(MESH.data_id, ORANGE);
    expect(setMeshColor).toHaveBeenCalledWith(OTHER_MESH.data_id, ORANGE);
    expect(stores.hybridViewerStore.remoteRender).toHaveBeenCalledTimes(ONCE);
    expect(stores.hybridViewerStore.remoteRender).toHaveBeenCalledAfter(setMeshColor);
  });

  test("styles the first viewer only by default", async () => {
    useViewersStore().viewers = [
      { id: "viewer_1", name: "Viewer 1", view_id: "view_1" },
      { id: "viewer_2", name: "Viewer 2", view_id: "view_2" },
    ];

    await runCommand("style/mesh/color", { ids: [MESH.data_id], color: ORANGE_HEX });

    expect(getDataStyleStore).toHaveBeenCalledWith("viewer_1");
    expect(getDataStyleStore).not.toHaveBeenCalledWith("viewer_2");
    expect(stores.hybridViewerStore.remoteRender).toHaveBeenCalledTimes(ONCE);
  });

  test("styles the named viewer only", async () => {
    useViewersStore().viewers = [
      { id: "viewer_1", name: "Viewer 1", view_id: "view_1" },
      { id: "viewer_2", name: "Viewer 2", view_id: "view_2" },
    ];

    await runCommand("style/mesh/color", {
      ids: [MESH.data_id],
      color: ORANGE_HEX,
      viewerId: "viewer_2",
    });

    expect(getDataStyleStore).toHaveBeenCalledWith("viewer_2");
    expect(getDataStyleStore).not.toHaveBeenCalledWith("viewer_1");
  });

  test("reports the data it could not style and keeps the others", async () => {
    const result = await runCommand("style/mesh/color", {
      ids: [MESH.data_id, MISSING_ID, MODEL.data_id],
      color: ORANGE_HEX,
    });

    expect(result).toStrictEqual({
      ids: [MESH.data_id],
      failed: [
        { id: MISSING_ID, error: MISSING_ERROR },
        { id: MODEL.data_id, error: '"brep" is a model; use the style/model routes' },
      ],
    });

    expectRouteResponse("style/mesh/color", result);

    expect(styleSetter(stores, "setMeshRemoteColor")).toHaveBeenCalledExactlyOnceWith(
      MESH.data_id,
      ORANGE,
    );
    expect(stores.hybridViewerStore.remoteRender).toHaveBeenCalledTimes(ONCE);
  });

  test("throws one message when no data could be styled, without rendering", async () => {
    await expect(
      runCommand("style/mesh/points/size", { ids: [MISSING_ID, MISSING_ID], size: 1 }),
    ).rejects.toHaveProperty("message", MISSING_ERROR);
    expect(stores.hybridViewerStore.remoteRender).not.toHaveBeenCalled();
  });
});

describe("the style viewer type checks", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setupStores(createStores());
  });

  test("accepts a mesh and any element it has", () => {
    expect(() => {
      checkMesh("viewer_1", MESH);
      checkMesh("viewer_1", MESH, "polygons");
    }).not.toThrow();
  });

  test("lists the elements the mesh has when one is missing", () => {
    expect(() => {
      checkMesh("viewer_1", MESH, "polyhedra");
    }).toThrow('"polyhedra" is not available on "surface"; available: points, polygons');
  });

  test("rejects a model on the mesh routes", () => {
    expect(() => {
      checkMesh("viewer_1", MODEL);
    }).toThrow('"brep" is a model; use the style/model routes');
  });

  test("accepts a model and rejects a mesh on the model routes", () => {
    expect(() => {
      checkModel(MODEL);
    }).not.toThrow();
    expect(() => {
      checkModel(MESH);
    }).toThrow('"surface" is a mesh; use the style/mesh routes');
  });

  test.each([IMAGE_2D, IMAGE_3D])(
    "rejects the image $name on the mesh and model routes",
    (image) => {
      expect(() => {
        checkMesh("viewer_1", image);
      }).toThrow(`"${image.name}" is an image; use the style/image routes`);
      expect(() => {
        checkMesh("viewer_1", image, "points");
      }).toThrow(`"${image.name}" is an image; use the style/image routes`);
      expect(() => {
        checkModel(image);
      }).toThrow(`"${image.name}" is an image; use the style/image routes`);
    },
  );

  test("accepts 2D and 3D images and rejects a mesh and a model on the image routes", () => {
    expect(() => {
      checkImage(IMAGE_2D);
      checkImage(IMAGE_3D);
    }).not.toThrow();
    expect(() => {
      checkImage(MESH);
    }).toThrow('"surface" is a mesh; use the style/mesh routes');
    expect(() => {
      checkImage(MODEL);
    }).toThrow('"brep" is a model; use the style/model routes');
  });
});
