// Third party imports
import { type DataItem, useDataStore } from "@ogw_front/stores/data";
import {
  getBackStore,
  getDataStyleStore,
  getHybridViewerStore,
} from "@vease/utils/external_stores";
import back_schemas from "@geode/opengeodeweb-back/opengeodeweb_back_schemas.json";
import { vi } from "vitest";

// Local imports
import { DEPTH, MESH, OTHER } from "@vease_tests/utils/filter_fixtures";
import type { RequestArgs } from "@vease_tests/utils/request_answers";
import { fakeDataId } from "@vease_tests/utils/route_response";
import { openViewer } from "@vease_tests/unit/utils/controller/handlers/open_viewer";

// Store mocks of the filter controller handler tests, which vi.mock @ogw_front/stores/data and @vease/utils/external_stores

const backSchemas = back_schemas.opengeodeweb_back;

const IMAGES: DataItem[] = [
  {
    ...MESH,
    data_id: fakeDataId("image-1"),
    name: "raster",
    viewer_object_type: "image",
    geode_object_type: "RasterImage2D",
  },
  {
    ...MESH,
    data_id: fakeDataId("image-2"),
    name: "volume",
    viewer_object_type: "image",
    geode_object_type: "RasterImage3D",
  },
];

const MIDDLE_TIME = 0.5;
const MAX_I = 4;
const MAX_J = 5;
const MAX_K = 6;
const MAX_INDICES: [number, number, number] = [MAX_I, MAX_J, MAX_K];
const PRESSURE = {
  attribute_name: "pressure",
  nb_items: 1,
  min_value: 0,
  max_value: 1,
  time_steps: [0, MIDDLE_TIME, 1],
};

const request = vi.fn<(args: RequestArgs) => Promise<unknown>>();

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

function setupFilterStores(): void {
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
  vi.mocked(useDataStore).mockReturnValue(dataStore as unknown as ReturnType<typeof useDataStore>);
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
}

export {
  IMAGES,
  MAX_INDICES,
  MIDDLE_TIME,
  PRESSURE,
  dataStore,
  hybridViewerStore,
  request,
  setupFilterStores,
  styleStore,
};
