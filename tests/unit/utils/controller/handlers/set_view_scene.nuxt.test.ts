import {
  CAMERA_OPTIONS,
  ONCE,
  ORANGE,
  Z_SCALING,
  hybridViewerStore,
  setupViewStores,
  viewerStore,
} from "@vease_tests/utils/view_fixtures";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { getDataStyleStore, type getHybridViewerStore } from "@vease/utils/external_stores";
import type { ColorRGBA } from "@geode/opengeodeweb-viewer/schema_types";
import { expectRouteResponse } from "@vease_tests/utils/route_response";
import { getTable } from "@ogw_internal/database/database.js";
import { runControllerCommand } from "@vease_tests/utils/controller_command";
import { useCameraManagerStore } from "@ogw_front/stores/camera_manager";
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
  getDataStyleStore: vi.fn<typeof getDataStyleStore>(),
  getHybridViewerStore: vi.fn<typeof getHybridViewerStore>(),
}));

const applySceneRemoteBackgroundColor = vi.fn<(color: ColorRGBA) => Promise<void>>();

describe("the view controller handlers", () => {
  beforeEach(async () => {
    await setupViewStores();
    vi.mocked(getDataStyleStore).mockReturnValue(
      // oxlint-disable-next-line no-unsafe-type-assertion -- established pattern for mocking partial stores
      { applySceneRemoteBackgroundColor } as unknown as ReturnType<typeof getDataStyleStore>,
    );
  });

  test("save stores the current camera and returns the saved positions", async () => {
    const result = await runControllerCommand("save-view", { name: "top" });

    const [saved] = await getTable<{ id: number; name: string }>("camera_positions").toArray();

    expect(saved?.name).toBe("top");
    expect(result).toStrictEqual({
      positions: [{ id: saved?.id, name: "top" }],
    });

    expectRouteResponse("view/save", result);
  });

  test("restore applies the saved camera", async () => {
    await useCameraManagerStore().saveCameraPosition("top", CAMERA_OPTIONS);
    const [saved] = await getTable<{ id: number }>("camera_positions").toArray();

    const result = await runControllerCommand("restore-view", { positionId: saved?.id });

    expect(result).toStrictEqual({ positionId: saved?.id, name: "top" });

    expectRouteResponse("view/restore", result);

    expect(hybridViewerStore.setCamera).toHaveBeenCalledWith(CAMERA_OPTIONS);
  });

  test("restore restores through the viewer when there is no render window", async () => {
    await useCameraManagerStore().saveCameraPosition("top", CAMERA_OPTIONS);
    const [saved] = await getTable<{ id: number }>("camera_positions").toArray();
    hybridViewerStore.genericRenderWindow.value = undefined;
    viewerStore.request.mockResolvedValue({});

    await runControllerCommand("restore-view", { positionId: saved?.id });

    expect(hybridViewerStore.setCamera).not.toHaveBeenCalled();
    expect(viewerStore.request).toHaveBeenCalledWith(
      expect.objectContaining({
        params: { viewer_id: "viewer_1", camera_options: CAMERA_OPTIONS },
      }),
    );
  });

  test("restore lists saved positions when the id is unknown", async () => {
    await useCameraManagerStore().saveCameraPosition("top", CAMERA_OPTIONS);

    await expect(runControllerCommand("restore-view", { positionId: 999 })).rejects.toThrow(
      /No camera position 999.*top/u,
    );
    expect(hybridViewerStore.setCamera).not.toHaveBeenCalled();
  });

  test("scene sets the z scaling and renders", async () => {
    const result = await runControllerCommand("set-scene", { zScaling: Z_SCALING });

    expect(result).toStrictEqual({ zScaling: Z_SCALING });

    expectRouteResponse("view/scene", result);

    expect(hybridViewerStore.setZScaling).toHaveBeenCalledWith(Z_SCALING);
    expect(hybridViewerStore.remoteRender).toHaveBeenCalledTimes(ONCE);
  });

  test("scene sets the background of the scene style from hex", async () => {
    const result = await runControllerCommand("set-scene", { backgroundColor: "#ff8800" });

    expect(result).toStrictEqual({ backgroundColor: "#ff8800" });
    expect(getDataStyleStore).toHaveBeenCalledWith("viewer_1");
    expect(applySceneRemoteBackgroundColor).toHaveBeenCalledWith({ ...ORANGE, alpha: 1 });
  });

  test("scene ignores the alpha of the background, as its route says", async () => {
    await runControllerCommand("set-scene", { backgroundColor: "#ff880080" });

    expect(applySceneRemoteBackgroundColor).toHaveBeenCalledWith({ ...ORANGE, alpha: 1 });
  });

  test("scene toggles axes and grid", async () => {
    await runControllerCommand("set-scene", { axes: true, grid: false });

    expect(viewerStore.request).toHaveBeenCalledWith(
      expect.objectContaining({ params: { viewer_id: "viewer_1", visibility: true } }),
    );
    expect(viewerStore.request).toHaveBeenCalledWith(
      expect.objectContaining({ params: { viewer_id: "viewer_1", visibility: false } }),
    );
  });

  test("scene needs at least one setting", async () => {
    await expect(runControllerCommand("set-scene", {})).rejects.toThrow(
      "scene needs zScaling, backgroundColor, axes or grid",
    );
    expect(hybridViewerStore.remoteRender).not.toHaveBeenCalled();
  });
});
