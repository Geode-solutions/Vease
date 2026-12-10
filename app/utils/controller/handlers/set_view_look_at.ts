// Third party imports
import { isModel } from "@ogw_front/utils/viewer_object_type";
import { useDataStore } from "@ogw_front/stores/data";

// Local imports
import { currentCamera, settleCamera, waitCameraIdle } from "@vease/utils/controller/camera";
import { getDataItem, resolveComponentIds } from "@vease/utils/controller/targets";
import type { Angle } from "@ogw_front/types/geometry";
import { ControllerError } from "@vease/utils/controller/errors";
import type { DataId } from "@geode/opengeodeweb-microservice/schema_types";
import type { ModelComponentId } from "@ogw_front/types/identifiers";
import type { Vector3 } from "@kitware/vtk.js/types";
import type { ViewerId } from "@geode/opengeodeweb-viewer/schema_types";
import { getHybridViewerStore } from "@vease/utils/external_stores";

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

interface LookAtParams {
  direction: Vector3;
  center?: Vector3;
  viewUp?: Vector3;
  id?: DataId;
  componentIds?: ModelComponentId[];
  viewAngle?: Angle;
}

// Starts from the camera at rest, and returns the final camera once the animated move settles
async function lookAt(params: LookAtParams): Promise<Record<string, unknown>> {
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

export { lookAt, viewerBlockIds };
