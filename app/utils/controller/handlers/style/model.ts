// Third party imports
import type { ColorRGBA, PointSize } from "@geode/opengeodeweb-viewer/schema_types";
import type { DataId } from "@geode/opengeodeweb-microservice/schema_types";
import type { DataItem } from "@ogw_front/stores/data";

// Local imports
import {
  MODEL_COMPONENT_TARGETS,
  type ModelComponentTarget,
  checkComponentIdsOwner,
  resolveComponentIds,
} from "@vease/utils/controller/targets";
import { type NonEmptyArray, isNonEmpty } from "@ogw_front/utils/arrays";
import {
  type StyleStore,
  checkModel,
  styleCommand,
} from "@vease/utils/controller/handlers/style/common";
import type { ControllerHandler } from "@vease/utils/controller/index";
import type { CssColor } from "@ogw_front/types/ui";
import type { ModelComponentId } from "@ogw_front/types/identifiers";
import { hexToRgba } from "@vease/utils/controller/color";
import { setDataVisibility } from "@vease/utils/data_actions";

type ComponentSetter<Value> = (
  store: StyleStore,
  modelId: DataId,
  componentIds: NonEmptyArray<ModelComponentId>,
  value: Value,
) => Promise<unknown>;

interface ModelComponentSetters {
  visibility: ComponentSetter<boolean>;
  color: ComponentSetter<ColorRGBA>;
  coloring: ComponentSetter<"constant" | "random">;
}

/* oxlint-disable typescript/promise-function-async -- thin forwards to the store setters, which are already async */
const MODEL_COMPONENT_SETTERS: Record<ModelComponentTarget, ModelComponentSetters> = {
  corners: {
    visibility: (store, modelId, ids, value) =>
      store.setModelCornersRemoteVisibility(modelId, ids, value),
    color: (store, modelId, ids, value) =>
      store.setModelCornersRemoteColor(modelId, ids, value, "constant"),
    coloring: (store, modelId, ids, value) =>
      store.setModelCornersRemoteActiveColoring(modelId, ids, value),
  },
  lines: {
    visibility: (store, modelId, ids, value) =>
      store.setModelLinesRemoteVisibility(modelId, ids, value),
    color: (store, modelId, ids, value) =>
      store.setModelLinesRemoteColor(modelId, ids, value, "constant"),
    coloring: (store, modelId, ids, value) =>
      store.setModelLinesRemoteActiveColoring(modelId, ids, value),
  },
  surfaces: {
    visibility: (store, modelId, ids, value) =>
      store.setModelSurfacesRemoteVisibility(modelId, ids, value),
    color: (store, modelId, ids, value) =>
      store.setModelSurfacesRemoteColor(modelId, ids, value, "constant"),
    coloring: (store, modelId, ids, value) =>
      store.setModelSurfacesRemoteActiveColoring(modelId, ids, value),
  },
  blocks: {
    visibility: (store, modelId, ids, value) =>
      store.setModelBlocksRemoteVisibility(modelId, ids, value),
    color: (store, modelId, ids, value) =>
      store.setModelBlocksRemoteColor(modelId, ids, value, "constant"),
    coloring: (store, modelId, ids, value) =>
      store.setModelBlocksRemoteActiveColoring(modelId, ids, value),
  },
};
/* oxlint-enable typescript/promise-function-async */

interface ComponentParams {
  ids: DataId[];
  componentIds?: ModelComponentId[];
}

// Without componentIds every component of the target type is styled
async function targetComponents(
  item: DataItem,
  target: ModelComponentTarget,
  { ids, componentIds }: ComponentParams,
): Promise<ModelComponentId[]> {
  checkModel(item);
  checkComponentIdsOwner(ids, componentIds);
  const resolved = await resolveComponentIds(item, target, componentIds);
  return resolved;
}

function componentCommands(target: ModelComponentTarget): Record<string, ControllerHandler> {
  const setters = MODEL_COMPONENT_SETTERS[target];
  return {
    [`style/model/${target}/visibility`]: styleCommand(
      async (store, item, params: ComponentParams & { visibility: boolean }) => {
        const components = await targetComponents(item, target, params);
        if (!isNonEmpty(components)) {
          return;
        }
        await setters.visibility(store, item.data_id, components, params.visibility);
      },
    ),
    [`style/model/${target}/color`]: styleCommand(
      async (store, item, params: ComponentParams & { color: CssColor }) => {
        const components = await targetComponents(item, target, params);
        if (!isNonEmpty(components)) {
          return;
        }
        await setters.color(store, item.data_id, components, hexToRgba(params.color));
      },
    ),
    [`style/model/${target}/coloring`]: styleCommand(
      async (store, item, params: ComponentParams & { coloring: "constant" | "random" }) => {
        const components = await targetComponents(item, target, params);
        if (!isNonEmpty(components)) {
          return;
        }
        await setters.coloring(store, item.data_id, components, params.coloring);
      },
    ),
  };
}

const MODEL_STYLE_COMMANDS: Record<string, ControllerHandler> = {
  // The whole model visibility also shows or hides it in the data tree of the viewer
  "style/model/visibility": styleCommand(
    async (_store, item, { visibility }: { visibility: boolean }, viewerId) => {
      checkModel(item);
      await setDataVisibility(item.data_id, visibility, [viewerId]);
    },
  ),
  "style/model/points/visibility": styleCommand(
    async (store, item, { visibility }: { visibility: boolean }) => {
      checkModel(item);
      await store.setModelPointsRemoteVisibility(item.data_id, visibility);
    },
  ),
  "style/model/points/size": styleCommand(async (store, item, { size }: { size: PointSize }) => {
    checkModel(item);
    await store.setModelPointsRemoteSize(item.data_id, size);
  }),
  "style/model/edges/visibility": styleCommand(
    async (store, item, { visibility }: { visibility: boolean }) => {
      checkModel(item);
      await store.setModelEdgesRemoteVisibility(item.data_id, visibility);
    },
  ),
  ...Object.fromEntries(
    MODEL_COMPONENT_TARGETS.flatMap((target) => Object.entries(componentCommands(target))),
  ),
};

export { MODEL_STYLE_COMMANDS };
