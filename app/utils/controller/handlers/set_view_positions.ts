// Third party imports
import type { ViewerId } from "@ogw_front/stores/viewers";
import { useCameraManagerStore } from "@ogw_front/stores/camera_manager";

// Local imports
import type { CameraPositionId, CameraPositionName } from "@ogw_internal/database/types";
import {
  type CameraPositionRecord,
  listCameraPositions,
} from "@vease/utils/controller/handlers/viewer_state";
import { ControllerError, FAILED } from "@vease/utils/controller/errors";
import { currentCameraOptions } from "@vease/utils/controller/camera";
import { getHybridViewerStore } from "@vease/utils/external_stores";

type Applied = Record<string, unknown>;

// The camera of the viewer is saved under a name, with the other saved positions
async function saveCameraPosition(
  { name }: { name: CameraPositionName },
  viewerId: ViewerId,
): Promise<Applied> {
  const cameraOptions = currentCameraOptions(viewerId);
  if (cameraOptions === undefined) {
    throw new ControllerError("The viewer is not shown yet: open the 3D view first", FAILED);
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

async function restoreCameraPosition(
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

export { restoreCameraPosition, saveCameraPosition };
