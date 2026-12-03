// Third party imports
import type { ViewerId } from "@ogw_front/stores/viewers";
import { isModel } from "@ogw_front/utils/viewer_object_type";
import { useDataStore } from "@ogw_front/stores/data";

// Local imports
import { type SceneSettings, applyScene } from "@vease/utils/controller/handlers/set_view_scene";
import { firstViewerId, inEveryViewer } from "@ogw_front/utils/every_viewer";
import { getDataItem, resolveComponentIds } from "@vease/utils/controller/targets";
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

async function scene(params: SceneSettings, viewerId: ViewerId): Promise<Applied> {
  const { zScaling, backgroundColor, axes, grid } = params;
  const applied = await applyScene({ zScaling, backgroundColor, axes, grid }, viewerId);
  return applied;
}

// Every view command renders once its change is applied, in every viewer unless it reads the first one
function viewCommand(
  action: (params: never, viewerId: ViewerId) => Applied | Promise<Applied>,
  firstViewerOnly = false,
): (params: unknown) => Promise<Applied> {
  return async (params) => {
    async function run(viewerId: ViewerId): Promise<Applied> {
      // oxlint-disable-next-line no-unsafe-type-assertion -- params are validated by the route schema of the action
      const applied = await action(params as never, viewerId);
      await getHybridViewerStore(viewerId).remoteRender();
      return applied;
    }
    if (firstViewerOnly) {
      const applied = await run(firstViewerId());
      return applied;
    }
    const applied = await inEveryViewer(run);
    return applied;
  };
}

const resetView = viewCommand(reset);
const focusView = viewCommand(focus);
const orientView = viewCommand(orient);
const saveView = viewCommand(saveCameraPosition, true);
const restoreView = viewCommand(restoreCameraPosition);
const setScene = viewCommand(scene);

export { focusView, orientView, resetView, restoreView, saveView, setScene };
