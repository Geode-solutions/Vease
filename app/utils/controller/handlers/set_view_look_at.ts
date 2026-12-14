// Third party imports
import { isModel } from "@ogw_front/utils/viewer_object_type";
import { useDataStore } from "@ogw_front/stores/data";

// Local imports
import { currentCamera, settleCamera, waitCameraIdle } from "@vease/utils/controller/camera";
import { getDataItem, resolveComponentIds } from "@vease/utils/controller/targets";
import type { Angle } from "@ogw_front/types/geometry";
import type { BlockId } from "@geode/opengeodeweb-viewer/schema_types";
import { ControllerError } from "@vease/utils/controller/errors";
import type { DataId } from "@geode/opengeodeweb-microservice/schema_types";
import type { ModelComponentId } from "@ogw_front/types/identifiers";
import type { Vector3 } from "@kitware/vtk.js/types";
import type { ViewerId } from "@ogw_front/stores/viewers";
import { getHybridViewerStore } from "@vease/utils/external_stores";
import { propagateCamera } from "@vease/utils/controller/target_viewers";

// The block ids of some components (geode ids) of a model, none for the whole data
async function viewerBlockIds(
  id: DataId,
  componentIds: ModelComponentId[] | undefined,
): Promise<BlockId[]> {
  const item = await getDataItem(id);
  if (componentIds !== undefined && !isModel(item)) {
    throw new ControllerError("componentIds only applies to models");
  }
  if (componentIds === undefined) {
    return [];
  }
  const resolved = await resolveComponentIds(item, undefined, componentIds);
  return useDataStore().getMeshComponentsBlockIds(id, resolved);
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
async function lookAt(params: LookAtParams, viewerId: ViewerId): Promise<Record<string, unknown>> {
  const { id, center, direction, viewUp, viewAngle } = params;
  if (id === undefined && params.componentIds !== undefined) {
    throw new ControllerError("componentIds needs the id of their model");
  }
  if (id === undefined && center === undefined) {
    throw new ControllerError("look_at needs a center or an id");
  }
  let blockIds: BlockId[] = [];
  if (id !== undefined) {
    blockIds = await viewerBlockIds(id, params.componentIds);
  }
  await waitCameraIdle(viewerId);
  await getHybridViewerStore(viewerId).lookAt({
    center,
    direction,
    viewUp,
    dataId: id,
    blockIds,
    viewAngle,
  });
  await settleCamera(viewerId);
  // The camera is already settled: only the linked viewers are left to follow
  await propagateCamera(viewerId);
  return { camera: currentCamera(viewerId) };
}

export { lookAt, viewerBlockIds };
