// Third party imports
import type { ViewerId } from "@ogw_front/stores/viewers";
import { isCameraOptions } from "@ogw_internal/stores/hybrid_viewer/camera";
import { toRaw } from "vue";
import { useCameraManagerStore } from "@ogw_front/stores/camera_manager";

// Local imports
import type { CameraPositionId, CameraPositionName } from "@ogw_internal/database/types";
import {
  type CameraPositionRecord,
  listCameraPositions,
} from "@vease/utils/controller/handlers/viewer_state";
import { ControllerError } from "@vease/utils/controller/errors";
import { getHybridViewerStore } from "@vease/utils/external_stores";

type Applied = Record<string, unknown>;

// The camera of the viewer is saved under a name, with the other saved positions
async function saveCameraPosition(
  { name }: { name: CameraPositionName },
  viewerId: ViewerId,
): Promise<Applied> {
  const cameraOptions = toRaw(getHybridViewerStore(viewerId).camera_options);
  if (!isCameraOptions(cameraOptions)) {
    throw new ControllerError("The viewer has no camera yet");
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
