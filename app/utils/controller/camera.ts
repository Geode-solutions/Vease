// Third party imports
import type { CameraOptions } from "@ogw_internal/stores/hybrid_viewer/vtk_types.js";
import type { Vector3 } from "@kitware/vtk.js/types";
import type { ViewerId } from "@ogw_front/stores/viewers";
import { getCameraOptions } from "@ogw_internal/stores/hybrid_viewer/camera_animation";
import { isCameraOptions } from "@ogw_internal/stores/hybrid_viewer/camera";
import { promiseTimeout } from "@vueuse/core";
import { toRaw } from "vue";
import { useViewerStore } from "@ogw_front/stores/viewer";
import viewer_schemas from "@geode/opengeodeweb-viewer/opengeodeweb_viewer_typed_schemas.js";
import type { vtkCamera } from "@kitware/vtk.js/Rendering/Core/Camera";

// Local imports
import { ControllerError, FAILED } from "@vease/utils/controller/errors";
import { getHybridViewerStore } from "@vease/utils/external_stores";

interface CameraDescription {
  position: Vector3;
  focalPoint: Vector3;
  viewUp: Vector3;
  viewAngle: number;
  distance: number;
}

interface CameraPlacement {
  position?: Vector3;
  focalPoint?: Vector3;
  viewUp?: Vector3;
  viewAngle?: number;
}

interface CameraRotation {
  azimuth?: number;
  elevation?: number;
  roll?: number;
  zoom?: number;
}

type CameraMove = CameraPlacement & CameraRotation;

// The longest camera animation lasts 1s: past this one, it is stuck and waiting more is pointless
const IDLE_TIMEOUT_MS = 3000;
const IDLE_POLL_MS = 50;

function describeCamera(options: CameraOptions): CameraDescription {
  return {
    position: options.position,
    focalPoint: options.focal_point,
    viewUp: options.view_up,
    viewAngle: options.view_angle,
    distance: options.distance,
  };
}

// The camera of the viewer as the store last saw it; undefined before the viewer showed anything
function currentCameraOptions(viewerId: ViewerId): CameraOptions | undefined {
  const options: Record<string, unknown> = toRaw(getHybridViewerStore(viewerId).camera_options);
  return isCameraOptions(options) ? options : undefined;
}

function currentCamera(viewerId: ViewerId): CameraDescription | undefined {
  const options = currentCameraOptions(viewerId);
  if (options === undefined) {
    return undefined;
  }
  return describeCamera(options);
}

function activeCamera(viewerId: ViewerId): vtkCamera {
  const renderWindow = getHybridViewerStore(viewerId).genericRenderWindow.value;
  if (renderWindow === undefined) {
    throw new ControllerError("The viewer is not shown yet: open the 3D view first", FAILED);
  }
  return renderWindow.getRenderer().getActiveCamera();
}

async function waitCameraIdle(viewerId: ViewerId): Promise<void> {
  const store = getHybridViewerStore(viewerId);
  const deadline = Date.now() + IDLE_TIMEOUT_MS;
  while (store.is_moving && Date.now() < deadline) {
    // oxlint-disable-next-line no-await-in-loop -- polling the end of the camera animation
    await promiseTimeout(IDLE_POLL_MS);
  }
}

// A camera move of the store syncs the remote viewer and the linked viewers itself, once its animation ends: wait for
// Both, so that a later screenshot sees the final camera
async function waitCameraSynced(viewerId: ViewerId): Promise<void> {
  await waitCameraIdle(viewerId);
  await getHybridViewerStore(viewerId).remoteCameraSynced();
}

// The moves made on the vtk camera directly are not synced by the store
async function sendCamera(viewerId: ViewerId): Promise<void> {
  await useViewerStore().request({
    schema: viewer_schemas.opengeodeweb_viewer.viewer.update_camera,
    params: { viewer_id: viewerId, camera_options: getCameraOptions(activeCamera(viewerId)) },
  });
}

function place(
  camera: vtkCamera,
  { position, focalPoint, viewUp, viewAngle }: CameraPlacement,
): void {
  if (focalPoint !== undefined) {
    camera.setFocalPoint(...focalPoint);
  }
  if (position !== undefined) {
    camera.setPosition(...position);
  }
  if (viewUp !== undefined) {
    camera.setViewUp(...viewUp);
  }
  if (viewAngle !== undefined) {
    camera.setViewAngle(viewAngle);
  }
}

function rotate(camera: vtkCamera, { azimuth, elevation, roll, zoom }: CameraRotation): void {
  if (azimuth !== undefined) {
    camera.azimuth(azimuth);
  }
  if (elevation !== undefined) {
    camera.elevation(elevation);
  }
  if (roll !== undefined) {
    camera.roll(roll);
  }
  if (zoom !== undefined) {
    camera.zoom(zoom);
  }
  camera.orthogonalizeViewUp();
}

function renderLocally(viewerId: ViewerId): void {
  const renderWindow = getHybridViewerStore(viewerId).genericRenderWindow.value;
  renderWindow?.getRenderer().resetCameraClippingRange();
  renderWindow?.getRenderWindow().render();
}

// Absolute settings first, then the relative moves, all around the focal point
async function moveCamera(move: CameraMove, viewerId: ViewerId): Promise<CameraDescription> {
  if (Object.values(move).every((value) => value === undefined)) {
    throw new ControllerError(
      "camera needs at least one of position, focalPoint, viewUp, viewAngle, azimuth, elevation, roll or zoom",
    );
  }
  await waitCameraIdle(viewerId);
  const camera = activeCamera(viewerId);
  place(camera, move);
  rotate(camera, move);
  renderLocally(viewerId);
  await sendCamera(viewerId);
  return describeCamera(getCameraOptions(camera));
}

export { currentCamera, currentCameraOptions, moveCamera, waitCameraIdle, waitCameraSynced };
export type { CameraDescription, CameraMove };
