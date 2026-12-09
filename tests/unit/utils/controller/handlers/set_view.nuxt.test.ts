// oxlint-disable max-lines
import { type DataItem, useDataStore } from "@ogw_front/stores/data";
import { type ViewerRequest, sentCameras } from "@vease_tests/utils/controller_handler_calls";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { newInstance as newCamera, type vtkCamera } from "@kitware/vtk.js/Rendering/Core/Camera";
import type { CameraOptions } from "@ogw_internal/stores/hybrid_viewer/vtk_types";
import { getHybridViewerStore } from "@vease/utils/external_stores";
import { getTable } from "@ogw_internal/database/database.js";
import { runControllerCommand } from "@vease_tests/utils/controller_command";
import { useCameraManagerStore } from "@ogw_front/stores/camera_manager";
import { useViewerStore } from "@ogw_front/stores/viewer";

vi.setConfig({ testTimeout: 10_000 });

vi.mock(import("@ogw_front/stores/data"), () => ({
  useDataStore: vi.fn<typeof useDataStore>(),
}));

vi.mock(import("@ogw_front/stores/viewer"), () => ({
  useViewerStore: vi.fn<typeof useViewerStore>(),
}));

vi.mock(import("@vease/utils/external_stores"), () => ({
  getHybridViewerStore: vi.fn<typeof getHybridViewerStore>(),
}));

const MODEL: DataItem = {
  data_id: "model-1",
  geode_id: "geode-1",
  name: "brep",
  viewer_object_type: "model",
  geode_object_type: "BRep",
  visible: true,
  created_at: "2026-10-09",
};

const MESH: DataItem = { ...MODEL, data_id: "mesh-1", name: "surface", viewer_object_type: "mesh" };

const IMAGE: DataItem = {
  ...MODEL,
  data_id: "image-1",
  name: "raster",
  viewer_object_type: "image",
  geode_object_type: "RasterImage2D",
};

const ONCE = 1;
const Z_SCALING = 3;
const ORANGE = { red: 255, green: 136, blue: 0 };
const FIRST_VIEWER_ID = 7;
const SECOND_VIEWER_ID = 8;
const VIEWER_IDS = [FIRST_VIEWER_ID, SECOND_VIEWER_ID];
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
  getMeshComponentsViewerIds: vi.fn<() => Promise<number[]>>(),
  getMeshComponentGeodeIds: vi.fn<(id: string, type: string) => Promise<string[]>>(),
};
const ANIMATION_MS = 100;
const AZIMUTH = 90;
const ZOOM = 2;
const FAR_Y = -10;
const FAR_POSITION: [number, number, number] = [0, FAR_Y, 0];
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
  camera_options: CAMERA_OPTIONS,
  is_moving: false,
  genericRenderWindow: { value: renderWindow as object | undefined },
};

describe("the view controller handlers", () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    /* oxlint-disable no-unsafe-type-assertion -- established pattern for mocking partial stores */
    vi.mocked(getHybridViewerStore).mockReturnValue(
      hybridViewerStore as unknown as ReturnType<typeof getHybridViewerStore>,
    );
    vi.mocked(useDataStore).mockReturnValue(
      dataStore as unknown as ReturnType<typeof useDataStore>,
    );
    vi.mocked(useViewerStore).mockReturnValue(
      viewerStore as unknown as ReturnType<typeof useViewerStore>,
    );
    /* oxlint-enable no-unsafe-type-assertion */
    dataStore.item.mockResolvedValue(MODEL);
    dataStore.getMeshComponentsViewerIds.mockResolvedValue(VIEWER_IDS);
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
  });

  test("reset resets the camera", async () => {
    await expect(runControllerCommand("reset-view")).resolves.toStrictEqual({});
    expect(hybridViewerStore.resetCamera).toHaveBeenCalledTimes(ONCE);
  });

  test("focus focuses the camera on the whole data", async () => {
    await runControllerCommand("focus-view", { id: MODEL.data_id });

    expect(hybridViewerStore.focusCameraOnObject).toHaveBeenCalledWith(MODEL.data_id, []);
  });

  test("focus converts component geode ids to viewer ids", async () => {
    await runControllerCommand("focus-view", {
      id: MODEL.data_id,
      componentIds: ["block-a", "block-b"],
    });

    expect(dataStore.getMeshComponentsViewerIds).toHaveBeenCalledWith(MODEL.data_id, [
      "block-a",
      "block-b",
    ]);
    expect(hybridViewerStore.focusCameraOnObject).toHaveBeenCalledWith(MODEL.data_id, VIEWER_IDS);
  });

  test("focus accepts components of different types", async () => {
    await runControllerCommand("focus-view", {
      id: MODEL.data_id,
      componentIds: ["surface-a", "block-b"],
    });

    expect(dataStore.getMeshComponentsViewerIds).toHaveBeenCalledWith(MODEL.data_id, [
      "surface-a",
      "block-b",
    ]);
  });

  test("focus rejects component ids the model does not have", async () => {
    await expect(
      runControllerCommand("focus-view", { id: MODEL.data_id, componentIds: ["block-a", "nope"] }),
    ).rejects.toThrow(
      `"${MODEL.name}" has no component with geode id nope; read vease://data/${MODEL.data_id} for its components`,
    );
    expect(hybridViewerStore.focusCameraOnObject).not.toHaveBeenCalled();
  });

  test("focus rejects an unknown id", async () => {
    dataStore.item.mockRejectedValue(new Error("Item not found: nope"));

    await expect(runControllerCommand("focus-view", { id: "nope" })).rejects.toThrow(
      'No data with id "nope"',
    );
  });

  test("focus rejects componentIds on a mesh", async () => {
    dataStore.item.mockResolvedValue(MESH);

    await expect(
      runControllerCommand("focus-view", { id: MESH.data_id, componentIds: ["a"] }),
    ).rejects.toThrow("componentIds only applies to models");
  });

  test("focus focuses the camera on a whole image", async () => {
    dataStore.item.mockResolvedValue(IMAGE);

    await expect(runControllerCommand("focus-view", { id: IMAGE.data_id })).resolves.toStrictEqual({
      id: IMAGE.data_id,
    });
    expect(hybridViewerStore.focusCameraOnObject).toHaveBeenCalledWith(IMAGE.data_id, []);
  });

  test("focus rejects componentIds on an image", async () => {
    dataStore.item.mockResolvedValue(IMAGE);

    await expect(
      runControllerCommand("focus-view", { id: IMAGE.data_id, componentIds: ["a"] }),
    ).rejects.toThrow("componentIds only applies to models");
    expect(dataStore.getMeshComponentGeodeIds).not.toHaveBeenCalled();
    expect(hybridViewerStore.focusCameraOnObject).not.toHaveBeenCalled();
  });

  test("orient returns once the animated camera reached the remote viewer", async () => {
    const movingWhenSent: boolean[] = [];
    viewerStore.request.mockImplementation(async () => {
      movingWhenSent.push(hybridViewerStore.is_moving);
      await Promise.resolve();
      return {};
    });
    hybridViewerStore.setCameraOrientation.mockImplementation(() => {
      hybridViewerStore.is_moving = true;
      setTimeout(() => {
        camera.setPosition(...FAR_POSITION);
        hybridViewerStore.is_moving = false;
      }, ANIMATION_MS);
    });

    await runControllerCommand("orient-view", { orientation: "zplus" });

    expect(movingWhenSent).toStrictEqual([false]);
    expect(sentCameras(viewerStore.request)).toStrictEqual([
      expect.objectContaining({ position: FAR_POSITION }),
    ]);
    expect(hybridViewerStore.remoteRender).toHaveBeenCalledTimes(ONCE);
  });

  test("look_at looks at a center from a direction", async () => {
    await runControllerCommand("look-at-view", {
      center: CENTER,
      direction: NORMAL,
      viewUp: NORTH,
      viewAngle: 20,
    });

    expect(hybridViewerStore.lookAt).toHaveBeenCalledWith({
      center: CENTER,
      direction: NORMAL,
      viewUp: NORTH,
      viewAngle: 20,
      blockIds: [],
    });
    expect(dataStore.item).not.toHaveBeenCalled();
  });

  test("look_at fits a data seen from a direction", async () => {
    await runControllerCommand("look-at-view", { id: MESH.data_id, direction: NORMAL });

    expect(dataStore.item).toHaveBeenCalledWith(MESH.data_id);
    expect(hybridViewerStore.lookAt).toHaveBeenCalledWith({
      dataId: MESH.data_id,
      direction: NORMAL,
      blockIds: [],
    });
  });

  test("look_at fits model components given by geode ids", async () => {
    await runControllerCommand("look-at-view", {
      id: MODEL.data_id,
      componentIds: ["block-a", "block-b"],
      center: CENTER,
      direction: NORMAL,
    });

    expect(dataStore.getMeshComponentsViewerIds).toHaveBeenCalledWith(MODEL.data_id, [
      "block-a",
      "block-b",
    ]);
    expect(hybridViewerStore.lookAt).toHaveBeenCalledWith({
      dataId: MODEL.data_id,
      center: CENTER,
      direction: NORMAL,
      blockIds: VIEWER_IDS,
    });
  });

  test("look_at needs a center or an id", async () => {
    await expect(runControllerCommand("look-at-view", { direction: NORMAL })).rejects.toThrow(
      "look_at needs a center or an id",
    );
    expect(hybridViewerStore.lookAt).not.toHaveBeenCalled();
  });

  test("look_at rejects componentIds without an id", async () => {
    await expect(
      runControllerCommand("look-at-view", {
        center: CENTER,
        componentIds: ["block-a"],
        direction: NORMAL,
      }),
    ).rejects.toThrow("componentIds needs the id of their model");
    expect(hybridViewerStore.lookAt).not.toHaveBeenCalled();
  });

  test("look_at rejects componentIds on a mesh", async () => {
    dataStore.item.mockResolvedValue(MESH);

    await expect(
      runControllerCommand("look-at-view", {
        id: MESH.data_id,
        componentIds: ["a"],
        direction: NORMAL,
      }),
    ).rejects.toThrow("componentIds only applies to models");
    expect(hybridViewerStore.lookAt).not.toHaveBeenCalled();
  });

  test("look_at rejects an unknown id", async () => {
    dataStore.item.mockRejectedValue(new Error("Item not found: nope"));

    await expect(
      runControllerCommand("look-at-view", { id: "nope", direction: NORMAL }),
    ).rejects.toThrow('No data with id "nope"');
  });

  test("look_at returns the final camera once the remote viewer has it", async () => {
    const movingWhenSent: boolean[] = [];
    viewerStore.request.mockImplementation(async () => {
      movingWhenSent.push(hybridViewerStore.is_moving);
      await Promise.resolve();
      return {};
    });
    hybridViewerStore.lookAt.mockImplementation(async () => {
      await Promise.resolve();
      hybridViewerStore.is_moving = true;
      setTimeout(() => {
        hybridViewerStore.camera_options = FINAL_CAMERA_OPTIONS;
        hybridViewerStore.is_moving = false;
      }, ANIMATION_MS);
    });

    const result = await runControllerCommand("look-at-view", {
      center: CENTER,
      direction: NORMAL,
    });

    expect(result).toStrictEqual({
      camera: {
        position: FINAL_CAMERA_OPTIONS.position,
        focalPoint: CENTER,
        viewUp: NORTH,
        viewAngle: VIEW_ANGLE,
        distance: FINAL_CAMERA_OPTIONS.distance,
      },
    });
    expect(movingWhenSent).toStrictEqual([false]);
    expect(hybridViewerStore.remoteRender).toHaveBeenCalledTimes(ONCE);
  });

  test("look_at waits for a running camera animation to end", async () => {
    const movingWhenCalled: boolean[] = [];
    hybridViewerStore.lookAt.mockImplementation(async () => {
      movingWhenCalled.push(hybridViewerStore.is_moving);
      await Promise.resolve();
    });
    hybridViewerStore.is_moving = true;
    setTimeout(() => {
      hybridViewerStore.is_moving = false;
    }, ANIMATION_MS);

    await runControllerCommand("look-at-view", { center: CENTER, direction: NORMAL });

    expect(movingWhenCalled).toStrictEqual([false]);
  });

  const SIDE_VIEW = { position: [0, -1, 0], focalPoint: [0, 0, 0], viewUp: [0, 0, 1] };

  test("camera places the camera, then moves it around the focal point", async () => {
    const result = await runControllerCommand("camera-view", {
      ...SIDE_VIEW,
      azimuth: AZIMUTH,
      zoom: ZOOM,
    });

    expect(camera.getPosition()[0]).toBeCloseTo(1);
    expect(camera.getPosition()[1]).toBeCloseTo(0);
    expect(camera.getViewAngle()).toBeCloseTo(VIEW_ANGLE / ZOOM);
    expect(result).toMatchObject({
      camera: { focalPoint: [0, 0, 0], viewAngle: camera.getViewAngle() },
    });
  });

  test("camera renders and sends the final camera to the remote viewer", async () => {
    await runControllerCommand("camera-view", { ...SIDE_VIEW, azimuth: AZIMUTH });

    expect(sentCameras(viewerStore.request)).toStrictEqual([
      expect.objectContaining({ position: camera.getPosition() }),
    ]);
    expect(renderer.resetCameraClippingRange).toHaveBeenCalledTimes(ONCE);
    expect(localRenderWindow.render).toHaveBeenCalledTimes(ONCE);
    expect(hybridViewerStore.remoteRender).toHaveBeenCalledTimes(ONCE);
  });

  test("camera needs at least one setting", async () => {
    await expect(runControllerCommand("camera-view")).rejects.toThrow(
      /camera needs at least one of/u,
    );
    expect(sentCameras(viewerStore.request)).toHaveLength(0);
  });

  test("camera needs the viewer to be shown", async () => {
    hybridViewerStore.genericRenderWindow.value = undefined;

    await expect(runControllerCommand("camera-view", { azimuth: AZIMUTH })).rejects.toThrow(
      /open the 3D view/u,
    );
  });

  test("orient sets the camera orientation", async () => {
    await expect(
      runControllerCommand("orient-view", { orientation: "zplus" }),
    ).resolves.toStrictEqual({
      orientation: "zplus",
    });
    expect(hybridViewerStore.setCameraOrientation).toHaveBeenCalledWith("zplus");
  });

  test("save stores the current camera and returns the saved positions", async () => {
    const result = await runControllerCommand("save-view", { name: "top" });

    const [saved] = await getTable<{ id: number; name: string }>("camera_positions").toArray();

    expect(saved?.name).toBe("top");
    expect(result).toStrictEqual({
      positions: [{ id: saved?.id, name: "top" }],
    });
  });

  test("restore applies the saved camera", async () => {
    await useCameraManagerStore().saveCameraPosition("top", CAMERA_OPTIONS);
    const [saved] = await getTable<{ id: number }>("camera_positions").toArray();

    await expect(
      runControllerCommand("restore-view", { positionId: saved?.id }),
    ).resolves.toStrictEqual({
      positionId: saved?.id,
      name: "top",
    });
    expect(hybridViewerStore.setCamera).toHaveBeenCalledWith(CAMERA_OPTIONS);
  });

  test("restore restores through the viewer when there is no render window", async () => {
    await useCameraManagerStore().saveCameraPosition("top", CAMERA_OPTIONS);
    const [saved] = await getTable<{ id: number }>("camera_positions").toArray();
    hybridViewerStore.genericRenderWindow.value = undefined;
    viewerStore.request.mockResolvedValue({});

    await runControllerCommand("restore-view", { positionId: saved?.id });

    expect(hybridViewerStore.setCamera).not.toHaveBeenCalled();
    expect(viewerStore.request).toHaveBeenCalledTimes(ONCE);
  });

  test("restore lists saved positions when the id is unknown", async () => {
    await useCameraManagerStore().saveCameraPosition("top", CAMERA_OPTIONS);

    await expect(runControllerCommand("restore-view", { positionId: 999 })).rejects.toThrow(
      /No camera position 999.*top/u,
    );
    expect(hybridViewerStore.setCamera).not.toHaveBeenCalled();
  });

  test("scene sets the z scaling and renders", async () => {
    await expect(runControllerCommand("set-scene", { zScaling: Z_SCALING })).resolves.toStrictEqual(
      {
        zScaling: Z_SCALING,
      },
    );
    expect(hybridViewerStore.setZScaling).toHaveBeenCalledWith(Z_SCALING);
    expect(hybridViewerStore.remoteRender).toHaveBeenCalledTimes(ONCE);
  });

  test("scene sets the background of both renderers from hex", async () => {
    await runControllerCommand("set-scene", { backgroundColor: "#ff8800" });

    expect(hybridViewerStore.setBackgroundColor).toHaveBeenCalledWith(ORANGE);
    expect(viewerStore.request).not.toHaveBeenCalled();
  });

  test("scene sets the background through the viewer when there is no render window", async () => {
    hybridViewerStore.genericRenderWindow.value = undefined;

    await runControllerCommand("set-scene", { backgroundColor: "#ff8800" });

    expect(hybridViewerStore.setBackgroundColor).not.toHaveBeenCalled();
    expect(viewerStore.request).toHaveBeenCalledWith(
      expect.objectContaining({ params: { color: ORANGE } }),
    );
  });

  test("scene toggles axes and grid", async () => {
    await runControllerCommand("set-scene", { axes: true, grid: false });

    expect(viewerStore.request).toHaveBeenCalledWith(
      expect.objectContaining({ params: { visibility: true } }),
    );
    expect(viewerStore.request).toHaveBeenCalledWith(
      expect.objectContaining({ params: { visibility: false } }),
    );
  });

  test("scene needs at least one setting", async () => {
    await expect(runControllerCommand("set-scene")).rejects.toThrow(
      "scene needs zScaling, backgroundColor, axes or grid",
    );
    expect(hybridViewerStore.remoteRender).not.toHaveBeenCalled();
  });
});
