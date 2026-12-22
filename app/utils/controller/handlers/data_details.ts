// Third party imports
import {
  type AttributeSummary,
  summarizeSources,
} from "@vease/utils/controller/handlers/data_details_attributes";
import {
  type ComponentSummary,
  componentStyle,
  describeCollectionComponents,
} from "@vease/utils/controller/handlers/data_details_components";
import { ControllerError, FAILED } from "@vease/utils/controller/errors";
import { type DataItem, useDataStore } from "@ogw_front/stores/data";
import type { GeodeImageType, GeodeObjectType } from "@geode/opengeodeweb-microservice/data_types";
import {
  MODEL_COMPONENT_TARGETS,
  MODEL_COMPONENT_TYPE,
  type ModelWholeTarget,
  type TargetName,
  getDataItem,
  meshTargetsOf,
} from "@vease/utils/controller/targets";
import {
  fetchSourceAttributes,
  meshAttributeSources,
  modelAttributeSources,
} from "@vease/utils/controller/attributes";
import { isImage, isMesh } from "@ogw_front/utils/viewer_object_type";
import { splitViewer, targetViewer } from "@vease/utils/controller/target_viewers";
import type { DataId } from "@geode/opengeodeweb-microservice/schema_types";
import type { ModelId } from "@ogw_front/types/identifiers";
import type { ViewerId } from "@ogw_front/stores/viewers";
import { getDataStyleStore } from "@vease/utils/external_stores";
import { styleSummary } from "@vease/utils/controller/style_summary";

interface TargetsDescription {
  targets: TargetName[];
  components?: ComponentSummary[];
  attributes: AttributeSummary[];
}

interface ImageDescription extends TargetsDescription {
  dimension: number;
}

const MODEL_WHOLE_TARGETS: ModelWholeTarget[] = ["points", "edges"];

const IMAGE_DIMENSION: Record<GeodeImageType, number> = {
  RasterImage2D: 2,
  RasterImage3D: 3,
};

function isImageType(geodeObjectType: GeodeObjectType): geodeObjectType is GeodeImageType {
  return Object.hasOwn(IMAGE_DIMENSION, geodeObjectType);
}

function isDetailsParams(params: unknown): params is { id: DataId } {
  return (
    typeof params === "object" && params !== null && "id" in params && typeof params.id === "string"
  );
}

// An image is only styled as a whole and carries no attributes: the back is not asked for them
function describeImage({ name, geode_object_type }: DataItem): ImageDescription {
  if (!isImageType(geode_object_type)) {
    throw new ControllerError(`"${name}" is an image of unknown type ${geode_object_type}`, FAILED);
  }
  return { dimension: IMAGE_DIMENSION[geode_object_type], targets: [], attributes: [] };
}

async function describeMesh(
  { data_id, geode_object_type }: DataItem,
  viewerId: ViewerId,
): Promise<TargetsDescription> {
  const targets = meshTargetsOf(data_id, viewerId);
  const sourceAttributes = await fetchSourceAttributes(
    data_id,
    meshAttributeSources(geode_object_type, targets),
  );
  return { targets, attributes: summarizeSources(sourceAttributes) };
}

async function describeModel(modelId: ModelId, viewerId: ViewerId): Promise<TargetsDescription> {
  // The store lists the collection components too: they are described with their items
  const meshComponentTypes = new Set<string>(Object.values(MODEL_COMPONENT_TYPE));
  const storedComponents = await useDataStore().getAllMeshComponents(modelId);
  const meshComponents = storedComponents
    .filter(({ category }) => meshComponentTypes.has(category))
    .map(({ geode_id, title, category }) => ({
      geodeId: geode_id,
      name: title,
      type: category,
      style: componentStyle(modelId, geode_id, viewerId),
    }));
  const componentTargets = MODEL_COMPONENT_TARGETS.map((target) => ({
    target,
    geodeIds: meshComponents
      .filter(({ type }) => type === MODEL_COMPONENT_TYPE[target])
      .map(({ geodeId }) => geodeId),
  })).filter(({ geodeIds }) => geodeIds.length > 0);
  const sourceAttributes = await fetchSourceAttributes(
    modelId,
    componentTargets.flatMap(({ target, geodeIds }) => modelAttributeSources(target, geodeIds)),
  );
  return {
    targets: [...MODEL_WHOLE_TARGETS, ...componentTargets.map(({ target }) => target)],
    components: [...meshComponents, ...(await describeCollectionComponents(modelId))],
    attributes: summarizeSources(sourceAttributes),
  };
}

async function describe(
  item: DataItem,
  viewerId: ViewerId,
): Promise<TargetsDescription | ImageDescription> {
  if (isImage(item)) {
    return describeImage(item);
  }
  if (isMesh(item)) {
    const description = await describeMesh(item, viewerId);
    return description;
  }
  const description = await describeModel(item.data_id, viewerId);
  return description;
}

async function dataDetails(params: unknown): Promise<unknown> {
  const { viewerId: named, params: request } = splitViewer<unknown>(params);
  if (!isDetailsParams(request)) {
    throw new ControllerError("data-details expects the id of a loaded data");
  }
  const item = await getDataItem(request.id);
  const { data_id, name, geode_object_type, viewer_object_type } = item;
  // The data is described in one viewer, the named one or the first
  const viewerId = targetViewer(named);
  const description = await describe(item, viewerId);
  return {
    id: data_id,
    name,
    geodeObjectType: geode_object_type,
    viewerObjectType: viewer_object_type,
    ...description,
    style: styleSummary(getDataStyleStore(viewerId).getStyle(data_id)),
  };
}

export { dataDetails };
