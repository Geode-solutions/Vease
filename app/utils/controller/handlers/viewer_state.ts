// Third party imports
import { getTable } from "@ogw_internal/database/database.js";

// Local imports
import { type CameraDescription, currentCamera } from "@vease/utils/controller/camera";
import type { CameraPositionId, CameraPositionName } from "@ogw_internal/database/types";
import { splitViewer, targetViewer } from "@vease/utils/controller/target_viewers";
import type { CameraOrientationKey } from "@ogw_internal/stores/hybrid_viewer/camera_helpers";
import type { ZScale } from "@ogw_front/types/geometry";
import { getHybridViewerStore } from "@vease/utils/external_stores";

interface CameraPositionRecord {
  id?: CameraPositionId;
  name: CameraPositionName;
}

interface ViewerState {
  zScaling: ZScale;
  camera?: CameraDescription;
  cameraPositions: CameraPositionRecord[];
  orientations: CameraOrientationKey[];
}

const ORIENTATIONS = ["xplus", "xminus", "yplus", "yminus", "zplus", "zminus"];

async function listCameraPositions(): Promise<CameraPositionRecord[]> {
  // The camera manager store only exposes positions as a live query ref, empty until its first emission
  const positions = await getTable<CameraPositionRecord>("camera_positions").toArray();
  return positions.map(({ id, name }) => ({ id, name }));
}

async function viewerState(params?: unknown): Promise<ViewerState> {
  // The state is the one of a single viewer, the named one or the first: a script reads one camera
  const viewerId = targetViewer(splitViewer(params).viewerId);
  const state: ViewerState = {
    zScaling: getHybridViewerStore(viewerId).zScale,
    cameraPositions: await listCameraPositions(),
    orientations: ORIENTATIONS,
  };
  // Left out rather than undefined, since the viewer has no camera before it showed anything
  const camera = currentCamera(viewerId);
  if (camera !== undefined) {
    state.camera = camera;
  }
  return state;
}

export { listCameraPositions, viewerState };
export type { CameraPositionRecord };
