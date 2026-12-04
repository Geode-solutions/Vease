// Third party imports
import { requireInEveryViewer } from "@ogw_front/utils/every_viewer";

// Local imports
import {
  type AttributeColoring,
  type AttributeRouteParams,
  type ColorByAttributeParams,
  type ColorByAttributeResult,
  resolveColorMap,
} from "@vease/utils/controller/handlers/style/attribute_coloring";
import {
  type AttributeKind,
  MESH_ELEMENT_ATTRIBUTE_KINDS,
  MODEL_COMPONENT_KINDS,
  type MeshElement,
  type ModelComponentTarget,
  checkComponentIdsOwner,
  getDataItem,
  isModelComponentTarget,
} from "@vease/utils/controller/targets";
import { checkMesh, checkModel } from "@vease/utils/controller/handlers/style/common";
import { forEachData, withFailed } from "@vease/utils/controller/for_each_data";
import { getDataStyleStore, getHybridViewerStore } from "@vease/utils/external_stores";
import {
  requestedTimeStepIndex,
  seriesTimeStepIndex,
} from "@vease/utils/controller/handlers/style/time_step";
import type { ControllerHandler } from "@vease/utils/controller/index";
import type { ViewerId } from "@ogw_front/stores/viewers";
import { attributeInput } from "@vease/utils/controller/handlers/style/attribute_input";
import { bindAttribute } from "@vease/utils/controller/attribute_setters";
import { checkRange } from "@vease/utils/controller/attribute_range";
import { findAttribute } from "@vease/utils/controller/attributes";

async function colorItemByAttribute(
  request: ColorByAttributeParams,
  viewerId: ViewerId,
): Promise<AttributeColoring> {
  const { id, target, componentIds, location } = request;
  checkRange(request.minimum, request.maximum);
  const found = await findAttribute(
    {
      id,
      name: request.attribute,
      target,
      location,
      componentIds,
    },
    viewerId,
  );
  const { attribute } = found;
  const requestedIndex = requestedTimeStepIndex(request.timeStep, attribute);
  const binding = bindAttribute(getDataStyleStore(viewerId), id, found);
  const colormap = resolveColorMap(request, binding, attribute.attribute_name);
  const input = attributeInput(request, attribute, colormap);
  await binding.apply(input);
  const timeStepIndex = seriesTimeStepIndex(requestedIndex, attribute, binding);
  if (timeStepIndex !== undefined) {
    await binding.applyTimeStep(timeStepIndex);
  }
  await binding.activate();
  const coloring: AttributeColoring = {
    id,
    target: found.target,
    location: found.kind,
    attribute: input.name,
    item: input.item,
    colormap,
    minimum: input.minimum,
    maximum: input.maximum,
  };
  if (timeStepIndex !== undefined) {
    coloring.timeStep = attribute.time_steps?.[timeStepIndex];
  }
  return coloring;
}

// Each data gets its own attribute range unless minimum and maximum are given
function attributeCommand(
  target: MeshElement | ModelComponentTarget,
  location: AttributeKind,
): ControllerHandler {
  return async (params): Promise<ColorByAttributeResult> => {
    // oxlint-disable-next-line no-unsafe-type-assertion -- params are validated by the route schema
    const { ids, name, ...request } = params as AttributeRouteParams;
    checkComponentIdsOwner(ids, request.componentIds);
    const result = await requireInEveryViewer(async (viewerId) => {
      const {
        ids: colored,
        results,
        failed,
      } = await forEachData(ids, async (dataId) => {
        const item = await getDataItem(dataId);
        if (isModelComponentTarget(target)) {
          checkModel(item);
        } else {
          checkMesh(viewerId, item, target);
        }
        const coloring = await colorItemByAttribute(
          {
            ...request,
            id: dataId,
            geodeObjectType: item.geode_object_type,
            attribute: name,
            target,
            location,
          },
          viewerId,
        );
        return coloring;
      });
      await getHybridViewerStore(viewerId).remoteRender();
      return withFailed({ ids: colored, attributes: results }, failed);
    });
    return result;
  };
}

const ATTRIBUTE_TARGETS = [
  ...Object.entries(MESH_ELEMENT_ATTRIBUTE_KINDS).map(([target, kinds]) => ({
    type: "mesh",
    target,
    kinds,
  })),
  ...Object.entries(MODEL_COMPONENT_KINDS).map(([target, kinds]) => ({
    type: "model",
    target,
    kinds,
  })),
];

const ATTRIBUTE_STYLE_COMMANDS: Record<string, ControllerHandler> = Object.fromEntries(
  ATTRIBUTE_TARGETS.flatMap(({ type, target, kinds }) =>
    kinds.map((kind) => [
      `style/${type}/${target}/${kind}/attribute`,
      // oxlint-disable-next-line no-unsafe-type-assertion -- the keys of both kind tables are targets
      attributeCommand(target as MeshElement | ModelComponentTarget, kind),
    ]),
  ),
);

export { ATTRIBUTE_STYLE_COMMANDS };
