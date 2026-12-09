// Third party imports
import { type DataItem, useDataStore } from "@ogw_front/stores/data";
import { getBackStore, getDataStyleStore } from "@vease/utils/external_stores";
import { vi } from "vitest";

// Local imports
import type { RequestArgs } from "@vease_tests/utils/controller_handlers";

// Data and store mocks of the attribute lookup tests, which vi.mock @ogw_front/stores/data and @vease/utils/external_stores

const MESH: DataItem = {
  data_id: "mesh-1",
  geode_id: "geode-1",
  name: "surface",
  viewer_object_type: "mesh",
  geode_object_type: "PolygonalSurface3D",
  visible: true,
  created_at: "2026-10-08",
};

const MODEL: DataItem = {
  ...MESH,
  data_id: "model-1",
  geode_id: "geode-2",
  name: "brep",
  viewer_object_type: "model",
  geode_object_type: "BRep",
};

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

const DEPTH = { attribute_name: "depth", nb_items: 1, min_value: 0, max_value: 10 };
const HEIGHT = { attribute_name: "height", nb_items: 1, min_value: 0, max_value: 1 };

const request = vi.fn<(args: RequestArgs) => Promise<unknown>>();
const getStyle = vi.fn<(id: string) => Record<string, unknown>>();
const item = vi.fn<(id: string) => Promise<DataItem>>();
const getMeshComponentGeodeIds = vi.fn<(id: string, type: string) => Promise<string[]>>();

function setupAttributeLookup(): void {
  vi.clearAllMocks();
  /* oxlint-disable no-unsafe-type-assertion -- established pattern for mocking partial stores */
  vi.mocked(useDataStore).mockReturnValue({
    item,
    getMeshComponentGeodeIds,
  } as unknown as ReturnType<typeof useDataStore>);
  vi.mocked(getDataStyleStore).mockReturnValue({
    getStyle,
  } as unknown as ReturnType<typeof getDataStyleStore>);
  vi.mocked(getBackStore).mockReturnValue({
    request,
  } as unknown as ReturnType<typeof getBackStore>);
  /* oxlint-enable no-unsafe-type-assertion */
  item.mockResolvedValue(MESH);
  getStyle.mockReturnValue({ visibility: true, points: {}, edges: {}, polygons: {} });
}

export {
  DEPTH,
  HEIGHT,
  IMAGES,
  MESH,
  MODEL,
  getMeshComponentGeodeIds,
  getStyle,
  item,
  request,
  setupAttributeLookup,
};
