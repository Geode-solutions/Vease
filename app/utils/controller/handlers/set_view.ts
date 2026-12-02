// Third party imports
import type { CameraOptions } from "@ogw_internal/stores/hybrid_viewer/vtk_types.js";
import type { ViewerId } from "@ogw_front/stores/viewers";
import { isModel } from "@ogw_front/utils/viewer_object_type";
import { toRaw } from "vue";
import { useCameraManagerStore } from "@ogw_front/stores/camera_manager";
import { useDataStore } from "@ogw_front/stores/data";

// Local imports
import type { CameraPositionId, CameraPositionName } from "@ogw_internal/database/types";
import {
  type CameraPositionRecord,
  listCameraPositions,
} from "@vease/utils/controller/handlers/viewer_state";
import { type SceneSettings, applyScene } from "@vease/utils/controller/handlers/set_view_scene";
import { firstViewerId, inEveryViewer } from "@vease/utils/controller/viewer";
import { getDataItem, resolveComponentIds } from "@vease/utils/controller/targets";
import type { BlockId } from "@geode/opengeodeweb-viewer/schema_types";
import type { CameraOrientationKey } from "@ogw_internal/stores/hybrid_viewer/camera_helpers";
import { ControllerError } from "@vease/utils/controller/errors";
import type { DataId } from "@geode/opengeodeweb-microservice/schema_types";
import type { ModelComponentId } from "@ogw_front/types/identifiers";
import { getHybridViewerStore } from "@vease/utils/external_stores";

type Applied = Record<string, unknown>;

function reset(_params: unknown, viewerId: ViewerId): Applied {
  getHybridViewerStore(viewerId).resetCamera();
  return {};
}

async function focus(
  params: { id: DataId; componentIds?: ModelComponentId[] },
  viewerId: ViewerId,
): Promise<Applied> {
  const { id } = params;
  const item = await getDataItem(id);
  if (params.componentIds !== undefined && !isModel(item)) {
    throw new ControllerError("componentIds only applies to models");
  }
  let blockIds: BlockId[] = [];
  if (params.componentIds !== undefined) {
    const componentIds = await resolveComponentIds(item, undefined, params.componentIds);
    blockIds = await useDataStore().getMeshComponentsBlockIds(id, componentIds);
  }
  await getHybridViewerStore(viewerId).focusCameraOnObject(id, blockIds);
  return { id };
}

function orient(
  { orientation }: { orientation: CameraOrientationKey },
  viewerId: ViewerId,
): Applied {
  getHybridViewerStore(viewerId).setCameraOrientation(orientation);
  return { orientation };
}

async function save({ name }: { name: CameraPositionName }, viewerId: ViewerId): Promise<Applied> {
  // oxlint-disable-next-line no-unsafe-type-assertion -- camera_options holds a full CameraOptions once the viewer is initialized
  const cameraOptions = toRaw(
    getHybridViewerStore(viewerId).camera_options,
  ) as unknown as CameraOptions;
  await useCameraManagerStore().saveCameraPosition(name, cameraOptions);
  return { positions: await listCameraPositions() };
}

function describePositions(positions: CameraPositionRecord[]): string {
  if (positions.length === 0) {
    return "none saved";
  }
  return positions.map(({ id, name }) => `${id} (${name})`).join(", ");
}

async function restore(
  { positionId }: { positionId: CameraPositionId },
  viewerId: ViewerId,
): Promise<Applied> {
  const cameraManagerStore = useCameraManagerStore();
  const position = await cameraManagerStore.getCameraPosition(positionId);
  if (position === undefined) {
    throw new ControllerError(
      `No camera position ${positionId}; saved positions: ${describePositions(await listCameraPositions())}`,
    );
  }
  const hybridViewerStore = getHybridViewerStore(viewerId);
  // Same fallback as the camera manager list: restore through the viewer when the render window is missing
  if (hybridViewerStore.genericRenderWindow.value === undefined) {
    await cameraManagerStore.restoreCameraPosition(viewerId, positionId);
  } else {
    hybridViewerStore.setCamera(position.camera_options);
  }
  return { positionId, name: position.name };
}

async function scene(params: SceneSettings, viewerId: ViewerId): Promise<Applied> {
  const { zScaling, backgroundColor, axes, grid } = params;
  const applied = await applyScene({ zScaling, backgroundColor, axes, grid }, viewerId);
  return applied;
}

// Every view command renders once its change is applied, in every viewer unless it reads the first one
function viewCommand(
  action: (params: never, viewerId: ViewerId) => Applied | Promise<Applied>,
  firstViewerOnly = false,
): (params: unknown) => Promise<Applied> {
  return async (params) => {
    async function run(viewerId: ViewerId): Promise<Applied> {
      // oxlint-disable-next-line no-unsafe-type-assertion -- params are validated by the route schema of the action
      const applied = await action(params as never, viewerId);
      await getHybridViewerStore(viewerId).remoteRender();
      return applied;
    }
    if (firstViewerOnly) {
      const applied = await run(firstViewerId());
      return applied;
    }
    const applied = await inEveryViewer(run);
    return applied;
  };
}

const resetView = viewCommand(reset);
const focusView = viewCommand(focus);
const orientView = viewCommand(orient);
const saveView = viewCommand(save, true);
const restoreView = viewCommand(restore);
const setScene = viewCommand(scene);

export { focusView, orientView, resetView, restoreView, saveView, setScene };
