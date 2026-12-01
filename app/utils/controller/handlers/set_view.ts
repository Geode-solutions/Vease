// Third party imports
import type { CameraOptions } from "@ogw_internal/stores/hybrid_viewer/vtk_types.js";
import type { SceneId } from "@ogw_front/stores/scenes";
import { controllerSceneId } from "@vease/utils/controller/scene";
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
import { getDataItem, resolveComponentIds } from "@vease/utils/controller/targets";
import type { CameraOrientationKey } from "@ogw_internal/stores/hybrid_viewer/camera_helpers";
import { ControllerError } from "@vease/utils/controller/errors";
import type { DataId } from "@geode/opengeodeweb-microservice/schema_types";
import type { ModelComponentId } from "@ogw_front/types/identifiers";
import type { ViewerId } from "@geode/opengeodeweb-viewer/schema_types";
import { getHybridViewerStore } from "@vease/utils/external_stores";

type Applied = Record<string, unknown>;

function reset(_params: unknown, sceneId: SceneId): Applied {
  getHybridViewerStore(sceneId).resetCamera();
  return {};
}

async function focus(
  params: { id: DataId; componentIds?: ModelComponentId[] },
  sceneId: SceneId,
): Promise<Applied> {
  const { id } = params;
  const item = await getDataItem(id);
  if (params.componentIds !== undefined && !isModel(item)) {
    throw new ControllerError("componentIds only applies to models");
  }
  let blockIds: ViewerId[] = [];
  if (params.componentIds !== undefined) {
    const componentIds = await resolveComponentIds(item, undefined, params.componentIds);
    blockIds = await useDataStore().getMeshComponentsViewerIds(id, componentIds);
  }
  await getHybridViewerStore(sceneId).focusCameraOnObject(id, blockIds);
  return { id };
}

function orient({ orientation }: { orientation: CameraOrientationKey }, sceneId: SceneId): Applied {
  getHybridViewerStore(sceneId).setCameraOrientation(orientation);
  return { orientation };
}

async function save({ name }: { name: CameraPositionName }, sceneId: SceneId): Promise<Applied> {
  // oxlint-disable-next-line no-unsafe-type-assertion -- camera_options holds a full CameraOptions once the viewer is initialized
  const cameraOptions = toRaw(
    getHybridViewerStore(sceneId).camera_options,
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
  sceneId: SceneId,
): Promise<Applied> {
  const cameraManagerStore = useCameraManagerStore();
  const position = await cameraManagerStore.getCameraPosition(positionId);
  if (position === undefined) {
    throw new ControllerError(
      `No camera position ${positionId}; saved positions: ${describePositions(await listCameraPositions())}`,
    );
  }
  const hybridViewerStore = getHybridViewerStore(sceneId);
  // Same fallback as the camera manager list: restore through the viewer when the render window is missing
  if (hybridViewerStore.genericRenderWindow.value === undefined) {
    await cameraManagerStore.restoreCameraPosition(sceneId, positionId);
  } else {
    hybridViewerStore.setCamera(position.camera_options);
  }
  return { positionId, name: position.name };
}

async function scene(params: SceneSettings, sceneId: SceneId): Promise<Applied> {
  const { zScaling, backgroundColor, axes, grid } = params;
  const applied = await applyScene({ zScaling, backgroundColor, axes, grid }, sceneId);
  return applied;
}

// Every view command renders once its change is applied
function viewCommand(
  action: (params: never, sceneId: SceneId) => Applied | Promise<Applied>,
): (params: unknown) => Promise<Applied> {
  return async (params) => {
    // oxlint-disable-next-line no-unsafe-type-assertion -- params are validated by the route schema of the action
    const sceneId = controllerSceneId();
    const applied = await action(params as never, sceneId);
    await getHybridViewerStore(sceneId).remoteRender();
    return applied;
  };
}

const resetView = viewCommand(reset);
const focusView = viewCommand(focus);
const orientView = viewCommand(orient);
const saveView = viewCommand(save);
const restoreView = viewCommand(restore);
const setScene = viewCommand(scene);

export { focusView, orientView, resetView, restoreView, saveView, setScene };
