// Third party imports
import { isModel } from "@ogw_front/utils/viewer_object_type";
import { useCameraManagerStore } from "@ogw_front/stores/camera_manager";
import { useDataStore } from "@ogw_front/stores/data";

// Local imports
import {
  type CameraMove,
  currentCamera,
  currentCameraOptions,
  moveCamera,
  settleCamera,
  waitCameraIdle,
} from "@vease/utils/controller/camera";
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
import type { Vector3 } from "@kitware/vtk.js/types";
import type { ViewerId } from "@geode/opengeodeweb-viewer/schema_types";
import { getHybridViewerStore } from "@vease/utils/external_stores";

type Applied = Record<string, unknown>;

function reset(): Applied {
  getHybridViewerStore().resetCamera();
  return {};
}

// The viewer ids of some components (geode ids) of a model, none for the whole data
async function viewerBlockIds(
  id: DataId,
  componentIds: ModelComponentId[] | undefined,
): Promise<ViewerId[]> {
  const item = await getDataItem(id);
  if (componentIds !== undefined && !isModel(item)) {
    throw new ControllerError("componentIds only applies to models");
  }
  if (componentIds === undefined) {
    return [];
  }
  const resolved = await resolveComponentIds(item, undefined, componentIds);
  return useDataStore().getMeshComponentsViewerIds(id, resolved);
}

async function focus(params: { id: DataId; componentIds?: ModelComponentId[] }): Promise<Applied> {
  const { id } = params;
  const blockIds = await viewerBlockIds(id, params.componentIds);
  await getHybridViewerStore().focusCameraOnObject(id, blockIds);
  return { id };
}

interface LookAtParams {
  direction: Vector3;
  center?: Vector3;
  viewUp?: Vector3;
  id?: DataId;
  componentIds?: ModelComponentId[];
  viewAngle?: number;
}

// Starts from the camera at rest, and returns the final camera once the animated move settles
async function lookAt(params: LookAtParams): Promise<Applied> {
  const { id, center, direction, viewUp, viewAngle } = params;
  if (id === undefined && params.componentIds !== undefined) {
    throw new ControllerError("componentIds needs the id of their model");
  }
  if (id === undefined && center === undefined) {
    throw new ControllerError("look_at needs a center or an id");
  }
  let blockIds: ViewerId[] = [];
  if (id !== undefined) {
    blockIds = await viewerBlockIds(id, params.componentIds);
  }
  await waitCameraIdle();
  await getHybridViewerStore().lookAt({
    center,
    direction,
    viewUp,
    dataId: id,
    blockIds,
    viewAngle,
  });
  await settleCamera();
  return { camera: currentCamera() };
}

function orient({ orientation }: { orientation: CameraOrientationKey }): Applied {
  getHybridViewerStore().setCameraOrientation(orientation);
  return { orientation };
}

async function save({ name }: { name: CameraPositionName }): Promise<Applied> {
  const cameraOptions = currentCameraOptions();
  if (cameraOptions === undefined) {
    throw new ControllerError("The viewer is not shown yet: open the 3D view first");
  }
  await useCameraManagerStore().saveCameraPosition(name, cameraOptions);
  return { positions: await listCameraPositions() };
}

function describePositions(positions: CameraPositionRecord[]): string {
  if (positions.length === 0) {
    return "none saved";
  }
  return positions.map(({ id, name }) => `${id} (${name})`).join(", ");
}

async function restore({ positionId }: { positionId: CameraPositionId }): Promise<Applied> {
  const cameraManagerStore = useCameraManagerStore();
  const position = await cameraManagerStore.getCameraPosition(positionId);
  if (position === undefined) {
    throw new ControllerError(
      `No camera position ${positionId}; saved positions: ${describePositions(await listCameraPositions())}`,
    );
  }
  const hybridViewerStore = getHybridViewerStore();
  // Same fallback as the camera manager list: restore through the viewer when the render window is missing
  if (hybridViewerStore.genericRenderWindow.value === undefined) {
    await cameraManagerStore.restoreCameraPosition(positionId);
  } else {
    hybridViewerStore.setCamera(position.camera_options);
  }
  return { positionId, name: position.name };
}

async function camera(params: CameraMove): Promise<Applied> {
  return { camera: await moveCamera(params) };
}

async function scene(params: SceneSettings): Promise<Applied> {
  const { zScaling, backgroundColor, axes, grid } = params;
  const applied = await applyScene({ zScaling, backgroundColor, axes, grid });
  return applied;
}

// Every view command renders once its change is applied.
// A camera move first waits until the remote viewer has the final camera, ready for a screenshot.
function viewCommand(
  action: (params: never) => Applied | Promise<Applied>,
  { movesCamera = false } = {},
): (params: unknown) => Promise<Applied> {
  return async (params) => {
    // oxlint-disable-next-line no-unsafe-type-assertion -- params are validated by the route schema of the action
    const applied = await action(params as never);
    if (movesCamera) {
      await settleCamera();
    }
    await getHybridViewerStore().remoteRender();
    return applied;
  };
}

const resetView = viewCommand(reset, { movesCamera: true });
const focusView = viewCommand(focus, { movesCamera: true });
const orientView = viewCommand(orient, { movesCamera: true });
// The look at command settles the camera itself, to return the final one
const lookAtView = viewCommand(lookAt);
const saveView = viewCommand(save);
const restoreView = viewCommand(restore, { movesCamera: true });
const cameraView = viewCommand(camera);
const setScene = viewCommand(scene);

export {
  cameraView,
  focusView,
  lookAtView,
  orientView,
  resetView,
  restoreView,
  saveView,
  setScene,
};
