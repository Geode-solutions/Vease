// Third party imports
import {
  type AttributeKind,
  type BackAttribute,
  MODEL_COMPONENT_TARGETS,
  MODEL_COMPONENT_TYPE,
  type ModelWholeTarget,
  type TargetName,
  getDataItem,
  meshTargetsOf,
} from "@vease/utils/controller/targets";
import type {
  AttributeName,
  AttributeRangeMaximum,
  AttributeRangeMinimum,
} from "@geode/opengeodeweb-viewer/schema_types";
import type { AttributeTimeValue, ColoringType } from "@ogw_front/types/attribute";
import type { Count, CssColor } from "@ogw_front/types/ui";
import { type DataItem, useDataStore } from "@ogw_front/stores/data";
import type { GeodeIdentified, ModelComponentId, ModelId } from "@ogw_front/types/identifiers";
import type { GeodeImageType, GeodeObjectType } from "@geode/opengeodeweb-microservice/data_types";
import type { ModelComponentName, ModelComponentType } from "@ogw_front/types/model";
import {
  type SourceAttributes,
  fetchSourceAttributes,
  meshAttributeSources,
  modelAttributeSources,
} from "@vease/utils/controller/attributes";
import { isColorRGBA, rgbaToHex } from "@vease/utils/controller/color";
import { isImage, isMesh } from "@ogw_front/utils/viewer_object_type";
import { ControllerError } from "@vease/utils/controller/errors";
import type { DataId } from "@geode/opengeodeweb-microservice/schema_types";
import { getAttributeRange } from "@ogw_front/utils/attributes";
import { getDataStyleStore } from "@vease/utils/external_stores";

interface AttributeSummary {
  target: TargetName;
  location: AttributeKind;
  name: AttributeName;
  nb_items: Count;
  min: AttributeRangeMinimum;
  max: AttributeRangeMaximum;
  time_steps?: AttributeTimeValue[];
}

// What a script needs to check its own changes; the store keeps more (attribute configs)
interface ComponentStyleSummary {
  visibility?: boolean;
  coloring?: ColoringType;
  color?: CssColor;
}

// A mesh component (corner, line, surface, block) carries its style,
// A collection component the geode ids of the components it holds
interface ComponentSummary extends GeodeIdentified {
  name: ModelComponentName;
  type: ModelComponentType;
  style?: ComponentStyleSummary;
  items?: ModelComponentId[];
}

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

function summarizeAttribute(
  target: TargetName,
  location: AttributeKind,
  attribute: BackAttribute,
): AttributeSummary {
  const { min, max } = getAttributeRange(attribute, 0);
  const { attribute_name: name, nb_items, time_steps } = attribute;
  const summary: AttributeSummary = { target, location, name, nb_items, min, max };
  if (time_steps !== undefined && time_steps.length > 0) {
    summary.time_steps = time_steps;
  }
  return summary;
}

function summarizeSources(sourceAttributes: SourceAttributes[]): AttributeSummary[] {
  return sourceAttributes.flatMap(({ source, attributes }) =>
    attributes.map((attribute) => summarizeAttribute(source.target, source.kind, attribute)),
  );
}

// An image is only styled as a whole and carries no attributes: the back is not asked for them
function describeImage({ name, geode_object_type }: DataItem): ImageDescription {
  if (!isImageType(geode_object_type)) {
    throw new ControllerError(`"${name}" is an image of unknown type ${geode_object_type}`);
  }
  return { dimension: IMAGE_DIMENSION[geode_object_type], targets: [], attributes: [] };
}

async function describeMesh({ data_id, geode_object_type }: DataItem): Promise<TargetsDescription> {
  const targets = meshTargetsOf(data_id);
  const sourceAttributes = await fetchSourceAttributes(
    data_id,
    meshAttributeSources(geode_object_type, targets),
  );
  return { targets, attributes: summarizeSources(sourceAttributes) };
}

// Visibility, color and coloring are kept per component.
// The style of the model only holds the defaults of each component type.
function componentStyle(modelId: ModelId, componentId: ModelComponentId): ComponentStyleSummary {
  const { visibility, coloring } = getDataStyleStore().getComponentStyle(modelId, componentId);
  const summary: ComponentStyleSummary = {};
  if (typeof visibility === "boolean") {
    summary.visibility = visibility;
  }
  if (typeof coloring === "object" && coloring !== null) {
    if ("active" in coloring && typeof coloring.active === "string") {
      summary.coloring = coloring.active;
    }
    if ("constant" in coloring && isColorRGBA(coloring.constant)) {
      summary.color = rgbaToHex(coloring.constant);
    }
  }
  return summary;
}

async function describeCollectionComponents(modelId: ModelId): Promise<ComponentSummary[]> {
  const byType = await useDataStore().fetchAllCollectionComponents(modelId);
  return Object.values(byType)
    .flat()
    .map(({ geode_id, title, category, children }) => ({
      geode_id,
      name: title,
      type: category,
      items: children.map((child) => child.geode_id),
    }));
}

async function describeModel(modelId: ModelId): Promise<TargetsDescription> {
  // The store lists the collection components too: they are described with their items
  const meshComponentTypes = new Set<string>(Object.values(MODEL_COMPONENT_TYPE));
  const storedComponents = await useDataStore().getAllMeshComponents(modelId);
  const meshComponents = storedComponents
    .filter(({ category }) => meshComponentTypes.has(category))
    .map(({ geode_id, title, category }) => ({
      geode_id,
      name: title,
      type: category,
      style: componentStyle(modelId, geode_id),
    }));
  const componentTargets = MODEL_COMPONENT_TARGETS.map((target) => ({
    target,
    geodeIds: meshComponents
      .filter(({ type }) => type === MODEL_COMPONENT_TYPE[target])
      .map(({ geode_id }) => geode_id),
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

async function describe(item: DataItem): Promise<TargetsDescription | ImageDescription> {
  if (isImage(item)) {
    return describeImage(item);
  }
  if (isMesh(item)) {
    const description = await describeMesh(item);
    return description;
  }
  const description = await describeModel(item.data_id);
  return description;
}

async function dataDetails(params: unknown): Promise<unknown> {
  if (!isDetailsParams(params)) {
    throw new ControllerError("data-details expects the id of a loaded data");
  }
  const item = await getDataItem(params.id);
  const { data_id, name, geode_object_type, viewer_object_type } = item;
  const description = await describe(item);
  return {
    id: data_id,
    name,
    geode_object_type,
    viewer_object_type,
    ...description,
    style: getDataStyleStore().getStyle(data_id),
  };
}

export { dataDetails };
