// Third party imports
import { type DataItem, useDataStore } from "@ogw_front/stores/data";
import { getBackStore, getDataStyleStore } from "@vease/utils/external_stores";
import { vi } from "vitest";

// Local imports
import { fakeDataId, fakeGeodeId } from "@vease_tests/utils/route_response";
import type { RequestArgs } from "@vease_tests/utils/request_answers";

// Data and store mocks of the data-details tests, which vi.mock @ogw_front/stores/data and @vease/utils/external_stores

const DEPTH_MAX = 10;

const MESH: DataItem = {
  data_id: fakeDataId("mesh-1"),
  geode_id: "geode-1",
  name: "surface",
  viewer_object_type: "mesh",
  geode_object_type: "PolygonalSurface3D",
  visible: true,
  created_at: "2026-10-08",
};

const MODEL: DataItem = {
  data_id: fakeDataId("model-1"),
  geode_id: "geode-2",
  name: "brep",
  viewer_object_type: "model",
  geode_object_type: "BRep",
  visible: true,
  created_at: "2026-10-08",
};

const IMAGE_2D: DataItem = {
  data_id: fakeDataId("image-1"),
  geode_id: "geode-3",
  name: "raster",
  viewer_object_type: "image",
  geode_object_type: "RasterImage2D",
  visible: true,
  created_at: "2026-10-08",
};

const IMAGE_3D: DataItem = {
  ...IMAGE_2D,
  data_id: fakeDataId("image-2"),
  geode_id: "geode-4",
  name: "volume",
  geode_object_type: "RasterImage3D",
};

const IMAGE_CASES = [
  { image: IMAGE_2D, dimension: 2 },
  { image: IMAGE_3D, dimension: 3 },
];

const MODEL_COMPONENTS = [
  {
    id: fakeGeodeId("c1"),
    geode_id: fakeGeodeId("c1"),
    title: "Corner 1",
    category: "Corner",
    block_id: 1,
    is_active: true,
  },
  {
    id: fakeGeodeId("s1"),
    geode_id: fakeGeodeId("s1"),
    title: "Top",
    category: "Surface",
    block_id: 2,
    is_active: true,
  },
  {
    id: fakeGeodeId("s2"),
    geode_id: fakeGeodeId("s2"),
    title: "Bottom",
    category: "Surface",
    block_id: 3,
    is_active: true,
  },
];

const request = vi.fn<(args: RequestArgs) => Promise<unknown>>();
const getStyle = vi.fn<(id: string) => Record<string, unknown>>();
const getComponentStyle = vi.fn<(id: string, componentId: string) => Record<string, unknown>>();
const item = vi.fn<(id: string) => Promise<DataItem>>();
const getAllMeshComponents = vi.fn<(id: string) => Promise<typeof MODEL_COMPONENTS>>();
const fetchAllCollectionComponents =
  vi.fn<(id: string) => Promise<Record<string, CollectionFixture[]>>>();

interface CollectionFixture {
  geode_id: string;
  title: string;
  category: string;
  children: { geode_id: string }[];
}

const FAULTS: CollectionFixture = {
  geode_id: fakeGeodeId("f1"),
  title: "Faults",
  category: "SurfaceCollection",
  children: [{ geode_id: fakeGeodeId("s1") }],
};
const BOUNDARY: CollectionFixture = {
  geode_id: fakeGeodeId("b1"),
  title: "Top boundary",
  category: "ModelBoundary",
  children: [{ geode_id: fakeGeodeId("s2") }, { geode_id: fakeGeodeId("c1") }],
};

function setupDataDetailsStores(): void {
  vi.clearAllMocks();
  /* oxlint-disable no-unsafe-type-assertion -- established pattern for mocking a partial store */
  vi.mocked(useDataStore).mockReturnValue({
    item,
    getAllMeshComponents,
    fetchAllCollectionComponents,
  } as unknown as ReturnType<typeof useDataStore>);
  vi.mocked(getDataStyleStore).mockReturnValue({
    getStyle,
    getComponentStyle,
  } as unknown as ReturnType<typeof getDataStyleStore>);
  vi.mocked(getBackStore).mockReturnValue({
    request,
  } as unknown as ReturnType<typeof getBackStore>);
  /* oxlint-enable no-unsafe-type-assertion */
  fetchAllCollectionComponents.mockResolvedValue({});
  getComponentStyle.mockReturnValue({ coloring: {} });
}

export {
  BOUNDARY,
  DEPTH_MAX,
  FAULTS,
  IMAGE_2D,
  IMAGE_3D,
  IMAGE_CASES,
  MESH,
  MODEL,
  MODEL_COMPONENTS,
  fetchAllCollectionComponents,
  getAllMeshComponents,
  getComponentStyle,
  getStyle,
  item,
  request,
  setupDataDetailsStores,
};
