// Third party imports
import type { ViewerId } from "@ogw_front/stores/viewers";
import { isModel } from "@ogw_front/utils/viewer_object_type";
import { useDataStore } from "@ogw_front/stores/data";

// Local imports
import { type CameraMove, moveCamera, settleCamera } from "@vease/utils/controller/camera";
import { type SceneSettings, applyScene } from "@vease/utils/controller/handlers/set_view_scene";
import { getDataItem, resolveComponentIds } from "@vease/utils/controller/targets";
import { propagateCamera, splitViewer, targetViewer } from "@vease/utils/controller/target_viewers";
import {
  restoreCameraPosition,
  saveCameraPosition,
} from "@vease/utils/controller/handlers/set_view_positions";
import type { BlockId } from "@geode/opengeodeweb-viewer/schema_types";
import type { CameraOrientationKey } from "@ogw_internal/stores/hybrid_viewer/camera_helpers";
import { ControllerError } from "@vease/utils/controller/errors";
import type { DataId } from "@geode/opengeodeweb-microservice/schema_types";
import type { ModelComponentId } from "@ogw_front/types/identifiers";
import { getHybridViewerStore } from "@vease/utils/external_stores";

type Applied = Record<string, unknown>;

interface ViewCommandOptions {
  // A camera move waits until the remote viewer has the final camera, ready for a screenshot
  movesCamera?: boolean;
}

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

async function camera(params: CameraMove, viewerId: ViewerId): Promise<Applied> {
  const moved = await moveCamera(params, viewerId);
  // The camera is already settled by its move: only the linked viewers are left to follow
  await propagateCamera(viewerId);
  return { camera: moved };
}

async function scene(params: SceneSettings, viewerId: ViewerId): Promise<Applied> {
  const { zScaling, backgroundColor, axes, grid } = params;
  const applied = await applyScene({ zScaling, backgroundColor, axes, grid }, viewerId);
  if (zScaling !== undefined) {
    // Linked viewers take the z scaling along with the camera
    await propagateCamera(viewerId);
  }
  return applied;
}

// Every view command runs in one viewer, the named one or the first, and renders once its change is applied
function viewCommand(
  action: (params: never, viewerId: ViewerId) => Applied | Promise<Applied>,
  { movesCamera = false }: ViewCommandOptions = {},
): (params: unknown) => Promise<Applied> {
  return async (request) => {
    const { viewerId: named, params } = splitViewer<never>(request);
    const viewerId = targetViewer(named);
    const applied = await action(params, viewerId);
    if (movesCamera) {
      await settleCamera(viewerId);
      await propagateCamera(viewerId);
    }
    await getHybridViewerStore(viewerId).remoteRender();
    return applied;
  };
}

const resetView = viewCommand(reset, { movesCamera: true });
const focusView = viewCommand(focus, { movesCamera: true });
const orientView = viewCommand(orient, { movesCamera: true });
const saveView = viewCommand(saveCameraPosition);
const restoreView = viewCommand(restoreCameraPosition, { movesCamera: true });
const cameraView = viewCommand(camera);
const setScene = viewCommand(scene);

export { cameraView, focusView, orientView, resetView, restoreView, saveView, setScene };
