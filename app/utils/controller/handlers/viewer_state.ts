// Third party imports
import { getTable } from "@ogw_internal/database/database.js";

// Local imports
import { type CameraDescription, currentCamera } from "@vease/utils/controller/camera";
import { getHybridViewerStore } from "@vease/utils/external_stores";

interface CameraPositionRecord {
  id?: number;
  name: string;
}

interface ViewerState {
  zScaling: number;
  camera?: CameraDescription;
  cameraPositions: CameraPositionRecord[];
  orientations: string[];
}

const ORIENTATIONS = ["xplus", "xminus", "yplus", "yminus", "zplus", "zminus"];

async function listCameraPositions(): Promise<CameraPositionRecord[]> {
  // The camera manager store only exposes positions as a live query ref, empty until its first emission
  const positions = await getTable<CameraPositionRecord>("camera_positions").toArray();
  return positions.map(({ id, name }) => ({ id, name }));
}

async function viewerState(): Promise<ViewerState> {
  const state: ViewerState = {
    zScaling: getHybridViewerStore().zScale,
    cameraPositions: await listCameraPositions(),
    orientations: ORIENTATIONS,
  };
  // Left out rather than undefined, since the viewer has no camera before it showed anything
  const camera = currentCamera();
  if (camera !== undefined) {
    state.camera = camera;
  }
  return state;
}

export { listCameraPositions, viewerState };
export type { CameraPositionRecord };
