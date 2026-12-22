// Third party imports
import { type DataItem, useDataStore } from "@ogw_front/stores/data";
import { newInstance as newCamera, type vtkCamera } from "@kitware/vtk.js/Rendering/Core/Camera";
import type { CameraOptions } from "@ogw_internal/stores/hybrid_viewer/vtk_types";
import { getHybridViewerStore } from "@vease/utils/external_stores";
import { getTable } from "@ogw_internal/database/database.js";
import { useViewerStore } from "@ogw_front/stores/viewer";
import { vi } from "vitest";

// Local imports
import type { ViewerRequest } from "@vease_tests/utils/controller_handler_calls";
import { fakeDataId } from "@vease_tests/utils/route_response";
import { openViewer } from "@vease_tests/unit/utils/controller/handlers/open_viewer";

// Data and store mocks of the view controller handler tests, which vi.mock the data and viewer stores and @vease/utils/external_stores

const MODEL: DataItem = {
  data_id: fakeDataId("model-1"),
  geode_id: "geode-1",
  name: "brep",
  viewer_object_type: "model",
  geode_object_type: "BRep",
  visible: true,
  created_at: "2026-10-09",
};

const MESH: DataItem = {
  ...MODEL,
  data_id: fakeDataId("mesh-1"),
  name: "surface",
  viewer_object_type: "mesh",
};

const IMAGE: DataItem = {
  ...MODEL,
  data_id: fakeDataId("image-1"),
  name: "raster",
  viewer_object_type: "image",
  geode_object_type: "RasterImage2D",
};

const ONCE = 1;
const Z_SCALING = 3;
const ORANGE = { red: 255, green: 136, blue: 0 };
const FIRST_BLOCK_ID = 7;
const SECOND_BLOCK_ID = 8;
const BLOCK_IDS = [FIRST_BLOCK_ID, SECOND_BLOCK_ID];
const VIEW_ANGLE = 30;
const NEAR = 0.1;
const FAR = 100;
const CAMERA_OPTIONS: CameraOptions = {
  focal_point: [0, 0, 0],
  view_up: [0, 0, 1],
  position: [1, 1, 1],
  view_angle: VIEW_ANGLE,
  clipping_range: [NEAR, FAR],
  distance: 1,
};

const dataStore = {
  item: vi.fn<(id: string) => Promise<DataItem>>(),
  getMeshComponentsBlockIds: vi.fn<() => Promise<number[]>>(),
  getMeshComponentGeodeIds: vi.fn<(id: string, type: string) => Promise<string[]>>(),
};
const ANIMATION_MS = 100;
const AZIMUTH = 90;
const ZOOM = 2;
const CENTER: [number, number, number] = [1, 2, 3];
const NORMAL: [number, number, number] = [0, 0, 1];
const NORTH: [number, number, number] = [0, 1, 0];
const LOOK_AT_DISTANCE = 10;
const FINAL_CAMERA_OPTIONS: CameraOptions = {
  ...CAMERA_OPTIONS,
  focal_point: CENTER,
  position: [CENTER[0], CENTER[1], CENTER[2] + LOOK_AT_DISTANCE],
  view_up: NORTH,
  distance: LOOK_AT_DISTANCE,
};

const viewerStore = { request: vi.fn<(args: ViewerRequest) => Promise<unknown>>() };
const camera = newCamera();
const renderer = {
  getActiveCamera: (): vtkCamera => camera,
  resetCameraClippingRange: vi.fn<() => void>(),
};
const localRenderWindow = { render: vi.fn<() => void>() };
const renderWindow = {
  getRenderer: (): typeof renderer => renderer,
  getRenderWindow: (): typeof localRenderWindow => localRenderWindow,
};
const hybridViewerStore = {
  resetCamera: vi.fn<() => void>(),
  focusCameraOnObject: vi.fn<() => Promise<void>>(),
  setCameraOrientation: vi.fn<() => void>(),
  lookAt: vi.fn<(options: Record<string, unknown>) => Promise<void>>(),
  setCamera: vi.fn<() => void>(),
  setZScaling: vi.fn<() => Promise<void>>(),
  setBackgroundColor: vi.fn<(color: typeof ORANGE) => Promise<void>>(),
  remoteRender: vi.fn<() => Promise<void>>(),
  remoteCameraSynced: vi.fn<() => Promise<void>>(),
  camera_options: CAMERA_OPTIONS,
  is_moving: false,
  genericRenderWindow: { value: renderWindow as object | undefined },
};

async function setupViewStores(): Promise<void> {
  vi.clearAllMocks();
  openViewer();
  /* oxlint-disable no-unsafe-type-assertion -- established pattern for mocking partial stores */
  vi.mocked(getHybridViewerStore).mockReturnValue(
    hybridViewerStore as unknown as ReturnType<typeof getHybridViewerStore>,
  );
  vi.mocked(useDataStore).mockReturnValue(dataStore as unknown as ReturnType<typeof useDataStore>);
  vi.mocked(useViewerStore).mockReturnValue(
    viewerStore as unknown as ReturnType<typeof useViewerStore>,
  );
  /* oxlint-enable no-unsafe-type-assertion */
  dataStore.item.mockResolvedValue(MODEL);
  dataStore.getMeshComponentsBlockIds.mockResolvedValue(BLOCK_IDS);
  dataStore.getMeshComponentGeodeIds.mockImplementation(async (_id, type) => {
    await Promise.resolve();
    return { Block: ["block-a", "block-b"], Surface: ["surface-a"] }[type] ?? [];
  });
  hybridViewerStore.genericRenderWindow.value = renderWindow;
  hybridViewerStore.is_moving = false;
  hybridViewerStore.camera_options = CAMERA_OPTIONS;
  viewerStore.request.mockResolvedValue({});
  camera.set({ position: [0, 0, 1], focalPoint: [0, 0, 0], viewUp: [0, 1, 0], viewAngle: 30 });
  await getTable("camera_positions").clear();
}

export {
  ANIMATION_MS,
  AZIMUTH,
  CAMERA_OPTIONS,
  CENTER,
  FINAL_CAMERA_OPTIONS,
  IMAGE,
  MESH,
  MODEL,
  NORMAL,
  NORTH,
  ONCE,
  ORANGE,
  BLOCK_IDS,
  VIEW_ANGLE,
  ZOOM,
  Z_SCALING,
  camera,
  dataStore,
  hybridViewerStore,
  localRenderWindow,
  renderer,
  setupViewStores,
  viewerStore,
};
