import {
  ANIMATION_MS,
  AZIMUTH,
  FAR_POSITION,
  ONCE,
  VIEW_ANGLE,
  ZOOM,
  camera,
  hybridViewerStore,
  localRenderWindow,
  renderer,
  setupViewStores,
  viewerStore,
} from "@vease_tests/utils/view_fixtures";
import { beforeEach, describe, expect, test, vi } from "vitest";
import type { getHybridViewerStore } from "@vease/utils/external_stores";
import { runControllerCommand } from "@vease_tests/utils/controller_command";
import { sentCameras } from "@vease_tests/utils/controller_handler_calls";
import type { useDataStore } from "@ogw_front/stores/data";
import type { useViewerStore } from "@ogw_front/stores/viewer";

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

describe("the view controller handlers", () => {
  beforeEach(async () => {
    await setupViewStores();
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
    await expect(runControllerCommand("camera-view", {})).rejects.toThrow(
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
});
