// oxlint-disable max-lines
import { type DataItem, useDataStore } from "@ogw_front/stores/data";
import { beforeEach, describe, expect, test, vi } from "vitest";
import {
  getBackStore,
  getDataStyleStore,
  getHybridViewerStore,
} from "@vease/utils/external_stores";
import back_schemas from "@geode/opengeodeweb-back/opengeodeweb_back_schemas.json";
import { controllerHandlers } from "@vease/utils/controller/index";
import { openViewer } from "@vease_tests/unit/utils/controller/handlers/open_viewer";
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

interface RequestArgs {
  schema: { $id: string };
  params?: Record<string, unknown>;
}

const backSchemas = back_schemas.opengeodeweb_back;

const MESH: DataItem = {
  data_id: "mesh-1",
  geode_id: "geode-1",
  name: "surface",
  viewer_object_type: "mesh",
  geode_object_type: "PolygonalSurface3D",
  visible: true,
  created_at: "2026-10-09",
};

const VERTEX_SCHEMA_ID = backSchemas.vertex_attribute_names.$id;
const OTHER: DataItem = { ...MESH, data_id: "mesh-2", name: "other" };
const IMAGES: DataItem[] = [
  {
    ...MESH,
    data_id: "image-1",
    name: "raster",
    viewer_object_type: "image",
    geode_object_type: "RasterImage2D",
  },
  {
    ...MESH,
    data_id: "image-2",
    name: "volume",
    viewer_object_type: "image",
    geode_object_type: "RasterImage3D",
  },
];

const DEPTH_MAX = 10;
const OTHER_DEPTH_MAX = 20;
const CUSTOM_MIN = 2;
const CUSTOM_MAX = 4;
const EXPLODE_FACTOR = 0.5;
const DEFAULT_EXPLODE_FACTOR = 0.2;
const SHRINK_FACTOR = 0.6;
const MIDDLE_TIME = 0.5;
const ONCE = 1;
const DEFAULT_SHRINK_FACTOR = 0.8;
const MAX_I = 4;
const MAX_J = 5;
const MAX_K = 6;
const MAX_INDICES: [number, number, number] = [MAX_I, MAX_J, MAX_K];
const DEPTH = { attribute_name: "depth", nb_items: 1, min_value: 0, max_value: DEPTH_MAX };
const PRESSURE = {
  attribute_name: "pressure",
  nb_items: 1,
  min_value: 0,
  max_value: 1,
  time_steps: [0, MIDDLE_TIME, 1],
};
const PLANES = [{ origin: [0, 0, 0], normal: [0, 0, 1] }];

const request = vi.fn<(args: RequestArgs) => Promise<unknown>>();

// Back answers for thresholds over several data, keyed by data id then by attribute schema
const DEPTH_UP_TO: Record<string, number> = {
  [MESH.data_id]: DEPTH_MAX,
  [OTHER.data_id]: OTHER_DEPTH_MAX,
};
const DEPTH_ON: Record<string, string> = {
  [MESH.data_id]: backSchemas.polygon_attribute_names.$id,
  [OTHER.data_id]: VERTEX_SCHEMA_ID,
};

async function depthUpToPerData({ params }: RequestArgs): Promise<unknown> {
  await Promise.resolve();
  return { attributes: [{ ...DEPTH, max_value: DEPTH_UP_TO[String(params?.id)] }] };
}

async function depthOnMeshOnly({ params }: RequestArgs): Promise<unknown> {
  await Promise.resolve();
  return { attributes: [DEPTH].filter(() => params?.id === MESH.data_id) };
}

async function depthOnPolygonsOfMeshAndVerticesOfOther({
  schema,
  params,
}: RequestArgs): Promise<unknown> {
  await Promise.resolve();
  return { attributes: [DEPTH].filter(() => DEPTH_ON[String(params?.id)] === schema.$id) };
}
const dataStore = { item: vi.fn<(id: string) => Promise<DataItem>>() };
const hybridViewerStore = {
  setShrink: vi.fn<() => Promise<void>>(),
  setExplode: vi.fn<() => Promise<void>>(),
  setSlice: vi.fn<() => Promise<[number, number, number]>>(),
  setClippingPlanes: vi.fn<() => Promise<void>>(),
  setThreshold: vi.fn<() => Promise<void>>(),
  remoteRender: vi.fn<() => Promise<void>>(),
};
const styleStore = { getStyle: vi.fn<(id: string) => Record<string, unknown>>() };

async function applyFilter(command: string, params: Record<string, unknown>): Promise<unknown> {
  const result = await controllerHandlers[command]?.(params);
  return result;
}

describe("the filter controller handlers", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    openViewer();
    /* oxlint-disable no-unsafe-type-assertion -- established pattern for mocking partial stores */
    vi.mocked(getDataStyleStore).mockReturnValue(
      styleStore as unknown as ReturnType<typeof getDataStyleStore>,
    );
    vi.mocked(getHybridViewerStore).mockReturnValue(
      hybridViewerStore as unknown as ReturnType<typeof getHybridViewerStore>,
    );
    vi.mocked(getBackStore).mockReturnValue({
      request,
    } as unknown as ReturnType<typeof getBackStore>);
    vi.mocked(useDataStore).mockReturnValue(
      dataStore as unknown as ReturnType<typeof useDataStore>,
    );
    /* oxlint-enable no-unsafe-type-assertion */
    dataStore.item.mockImplementation(async (id) => {
      await Promise.resolve();
      if (id === MESH.data_id) {
        return MESH;
      }
      if (id === OTHER.data_id) {
        return OTHER;
      }
      const image = IMAGES.find(({ data_id }) => data_id === id);
      if (image !== undefined) {
        return image;
      }
      throw new Error(`Item not found: ${id}`);
    });
    styleStore.getStyle.mockReturnValue({ visibility: true, points: {}, polygons: {} });
    hybridViewerStore.setSlice.mockResolvedValue(MAX_INDICES);
    request.mockImplementation(async ({ schema }) => {
      await Promise.resolve();
      return {
        attributes: [DEPTH, PRESSURE].filter(
          () => schema.$id === backSchemas.polygon_attribute_names.$id,
        ),
      };
    });
  });

  test("shrinks with the default factor", async () => {
    await expect(applyFilter("apply-shrink", { ids: [MESH.data_id] })).resolves.toStrictEqual({
      ids: [MESH.data_id],
      factor: DEFAULT_SHRINK_FACTOR,
    });
    expect(hybridViewerStore.setShrink).toHaveBeenCalledWith([MESH.data_id], DEFAULT_SHRINK_FACTOR);
    expect(hybridViewerStore.remoteRender).not.toHaveBeenCalled();
  });

  test("shrinks in the named viewer only", async () => {
    useViewersStore().viewers = [
      { id: "viewer_1", name: "Viewer 1", view_id: "view_1" },
      { id: "viewer_2", name: "Viewer 2", view_id: "view_2" },
    ];

    await applyFilter("apply-shrink", { ids: [MESH.data_id], viewerId: "viewer_2" });

    expect(getHybridViewerStore).toHaveBeenCalledWith("viewer_2");
    expect(getHybridViewerStore).not.toHaveBeenCalledWith("viewer_1");
    expect(hybridViewerStore.setShrink).toHaveBeenCalledTimes(ONCE);
  });

  test("shrinks several data with the given factor", async () => {
    await applyFilter("apply-shrink", {
      ids: [MESH.data_id, OTHER.data_id],
      factor: SHRINK_FACTOR,
    });

    expect(hybridViewerStore.setShrink).toHaveBeenCalledWith(
      [MESH.data_id, OTHER.data_id],
      SHRINK_FACTOR,
    );
  });

  test("removing a shrink restores factor 1", async () => {
    await applyFilter("apply-shrink", { ids: [MESH.data_id], remove: true });

    expect(hybridViewerStore.setShrink).toHaveBeenCalledWith([MESH.data_id], 1);
  });

  test("explodes with the default factor, or restores 0 when removing", async () => {
    await applyFilter("apply-explode", { ids: [MESH.data_id] });
    await applyFilter("apply-explode", { ids: [MESH.data_id], remove: true });
    await applyFilter("apply-explode", { ids: [MESH.data_id], factor: EXPLODE_FACTOR });

    expect(hybridViewerStore.setExplode).toHaveBeenNthCalledWith(
      1,
      [MESH.data_id],
      DEFAULT_EXPLODE_FACTOR,
    );
    expect(hybridViewerStore.setExplode).toHaveBeenNthCalledWith(2, [MESH.data_id], 0);
    expect(hybridViewerStore.setExplode).toHaveBeenNthCalledWith(3, [MESH.data_id], EXPLODE_FACTOR);
  });

  test("slices and reports the maximum indices", async () => {
    const slices = [{ axis: 2, index: 1 }];

    await expect(
      applyFilter("apply-slice", { ids: [MESH.data_id], slices }),
    ).resolves.toStrictEqual({
      ids: [MESH.data_id],
      maxIndices: MAX_INDICES,
    });
    expect(hybridViewerStore.setSlice).toHaveBeenCalledWith([MESH.data_id], slices);
  });

  test("slices need slices unless removing", async () => {
    await expect(applyFilter("apply-slice", { ids: [MESH.data_id] })).rejects.toThrow(
      "slice needs slices",
    );
    expect(hybridViewerStore.setSlice).not.toHaveBeenCalled();

    await applyFilter("apply-slice", { ids: [MESH.data_id], remove: true });

    expect(hybridViewerStore.setSlice).toHaveBeenCalledWith([MESH.data_id], []);
  });

  test("clips with planes, or clears them when removing", async () => {
    await applyFilter("apply-clip", { ids: [MESH.data_id], planes: PLANES });
    await applyFilter("apply-clip", { ids: [MESH.data_id], remove: true });

    expect(hybridViewerStore.setClippingPlanes).toHaveBeenNthCalledWith(1, [MESH.data_id], PLANES);
    expect(hybridViewerStore.setClippingPlanes).toHaveBeenNthCalledWith(2, [MESH.data_id], []);
    await expect(applyFilter("apply-clip", { ids: [MESH.data_id] })).rejects.toThrow(
      "clip needs planes",
    );
  });

  test("thresholds with the attribute range by default", async () => {
    await expect(
      applyFilter("apply-threshold", { ids: [MESH.data_id], attribute: "depth" }),
    ).resolves.toStrictEqual({
      ids: [MESH.data_id],
      attribute: "depth",
      location: "polygon",
      item: 0,
      minimum: 0,
      maximum: DEPTH_MAX,
    });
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

    await applyFilter("apply-threshold", {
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
        applyFilter("apply-threshold", { ids: [MESH.data_id], attribute: "depth", location }),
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
      applyFilter("apply-threshold", {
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
      applyFilter("apply-threshold", { ids: [MESH.data_id], attribute: "depth", location: "cell" }),
    ).rejects.toThrow('Attribute "depth" not found');
  });

  test("thresholds a time series on its first step array", async () => {
    await applyFilter("apply-threshold", { ids: [MESH.data_id], attribute: "pressure" });

    expect(hybridViewerStore.setThreshold).toHaveBeenCalledWith(
      [MESH.data_id],
      [expect.objectContaining({ name: "pressure@0" })],
    );
  });

  test("thresholds several data over the range they span together", async () => {
    request.mockImplementation(depthUpToPerData);

    await expect(
      applyFilter("apply-threshold", { ids: [MESH.data_id, OTHER.data_id], attribute: "depth" }),
    ).resolves.toMatchObject({ minimum: 0, maximum: OTHER_DEPTH_MAX });
    expect(hybridViewerStore.setThreshold).toHaveBeenCalledWith(
      [MESH.data_id, OTHER.data_id],
      [expect.objectContaining({ minimum: 0, maximum: OTHER_DEPTH_MAX })],
    );
  });

  test("threshold rejects an id that lacks the attribute", async () => {
    request.mockImplementation(depthOnMeshOnly);

    await expect(
      applyFilter("apply-threshold", { ids: [MESH.data_id, OTHER.data_id], attribute: "depth" }),
    ).rejects.toThrow(`Attribute "depth" not found on "${OTHER.name}"`);
    expect(hybridViewerStore.setThreshold).not.toHaveBeenCalled();
  });

  test.each(IMAGES)("threshold rejects the image $name, which has no attributes", async (image) => {
    await expect(
      applyFilter("apply-threshold", { ids: [MESH.data_id, image.data_id], attribute: "depth" }),
    ).rejects.toThrow(`"${image.name}" is an image: images have no attributes`);
    expect(request.mock.calls.map(([{ params }]) => params?.id)).not.toContain(image.data_id);
    expect(hybridViewerStore.setThreshold).not.toHaveBeenCalled();
  });

  test("threshold rejects data holding the attribute on points and on cells", async () => {
    request.mockImplementation(depthOnPolygonsOfMeshAndVerticesOfOther);

    await expect(
      applyFilter("apply-threshold", { ids: [MESH.data_id, OTHER.data_id], attribute: "depth" }),
    ).rejects.toThrow('"depth" is on points for some data and on cells for others');
    expect(hybridViewerStore.setThreshold).not.toHaveBeenCalled();
  });

  test("threshold needs an attribute unless removing, and removing clears it", async () => {
    await expect(applyFilter("apply-threshold", { ids: [MESH.data_id] })).rejects.toThrow(
      "threshold needs attribute",
    );

    await applyFilter("apply-threshold", { ids: [MESH.data_id], remove: true });

    expect(hybridViewerStore.setThreshold).toHaveBeenCalledWith([MESH.data_id], []);
  });

  test("threshold needs both minimum and maximum, or neither", async () => {
    await expect(
      applyFilter("apply-threshold", { ids: [MESH.data_id], attribute: "depth", minimum: 1 }),
    ).rejects.toThrow("Give both minimum and maximum");
  });

  test("threshold rejects a minimum greater than the maximum", async () => {
    await expect(
      applyFilter("apply-threshold", {
        ids: [MESH.data_id],
        attribute: "depth",
        minimum: CUSTOM_MAX,
        maximum: CUSTOM_MIN,
      }),
    ).rejects.toThrow(`minimum (${CUSTOM_MAX}) is greater than maximum (${CUSTOM_MIN})`);
    expect(hybridViewerStore.setThreshold).not.toHaveBeenCalled();
  });

  test("rejects an unknown id", async () => {
    await expect(applyFilter("apply-shrink", { ids: [MESH.data_id, "nope"] })).rejects.toThrow(
      'No data with id "nope"',
    );
    expect(hybridViewerStore.setShrink).not.toHaveBeenCalled();
  });
});
