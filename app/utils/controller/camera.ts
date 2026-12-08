// Third party imports
import type { CameraOptions } from "@ogw_internal/stores/hybrid_viewer/vtk_types.js";
import type { Vector3 } from "@kitware/vtk.js/types";
import { getCameraOptions } from "@ogw_internal/stores/hybrid_viewer/camera_animation";
import { promiseTimeout } from "@vueuse/core";
import { toRaw } from "vue";
import { useViewerStore } from "@ogw_front/stores/viewer";
import viewer_schemas from "@geode/opengeodeweb-viewer/opengeodeweb_viewer_typed_schemas.js";
import type { vtkCamera } from "@kitware/vtk.js/Rendering/Core/Camera";

// Local imports
import { ControllerError } from "@vease/utils/controller/errors";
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

function isCameraOptions(value: unknown): value is CameraOptions {
  return (
    typeof value === "object" &&
    value !== null &&
    "position" in value &&
    "focal_point" in value &&
    "view_up" in value
  );
}

// The camera as the store last saw it; undefined before the viewer showed anything
// Undefined until the viewer showed something
function currentCameraOptions(): CameraOptions | undefined {
  const options: unknown = toRaw(getHybridViewerStore().camera_options);
  return isCameraOptions(options) ? options : undefined;
}

function currentCamera(): CameraDescription | undefined {
  const options = currentCameraOptions();
  if (options === undefined) {
    return undefined;
  }
  return describeCamera(options);
}

function activeCamera(): vtkCamera {
  const renderWindow = getHybridViewerStore().genericRenderWindow.value;
  if (renderWindow === undefined) {
    throw new ControllerError("The viewer is not shown yet: open the 3D view first");
  }
  return renderWindow.getRenderer().getActiveCamera();
}

async function waitCameraIdle(): Promise<void> {
  const store = getHybridViewerStore();
  const deadline = Date.now() + IDLE_TIMEOUT_MS;
  while (store.is_moving && Date.now() < deadline) {
    // oxlint-disable-next-line no-await-in-loop -- polling the end of the camera animation
    await promiseTimeout(IDLE_POLL_MS);
  }
}

// Camera animations update the remote viewer only when they end, without a way to wait for it.
// Wait for the end, then send the final camera ourselves so that a later screenshot sees it.
async function settleCamera(): Promise<void> {
  if (getHybridViewerStore().genericRenderWindow.value === undefined) {
    return;
  }
  await waitCameraIdle();
  await useViewerStore().request({
    schema: viewer_schemas.opengeodeweb_viewer.viewer.update_camera,
    params: { camera_options: getCameraOptions(activeCamera()) },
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

function renderLocally(): void {
  const renderWindow = getHybridViewerStore().genericRenderWindow.value;
  renderWindow?.getRenderer().resetCameraClippingRange();
  renderWindow?.getRenderWindow().render();
}

// Absolute settings first, then the relative moves, all around the focal point
async function moveCamera(move: CameraMove): Promise<CameraDescription> {
  if (Object.values(move).every((value) => value === undefined)) {
    throw new ControllerError(
      "camera needs at least one of position, focalPoint, viewUp, viewAngle, azimuth, elevation, roll or zoom",
    );
  }
  await waitCameraIdle();
  const camera = activeCamera();
  place(camera, move);
  rotate(camera, move);
  renderLocally();
  await settleCamera();
  return describeCamera(getCameraOptions(camera));
}

export { currentCamera, currentCameraOptions, moveCamera, settleCamera, waitCameraIdle };
export type { CameraDescription, CameraMove };
