// Third party imports
import {
  type AttributeKind,
  type BackAttribute,
  MODEL_COMPONENT_KINDS,
  type MeshElement,
  type ModelComponentTarget,
  TARGET_PRIORITY,
  type TargetName,
  fetchAttributes,
  getDataItem,
  isModelComponentTarget,
  meshAttributeKinds,
  meshTargetsOf,
  modelComponentGeodeIds,
  resolveComponentIds,
} from "@vease/utils/controller/targets";
import { ControllerError, errorMessage } from "@vease/utils/controller/errors";
import { isImage, isModel } from "@ogw_front/utils/viewer_object_type";
import type { AttributeName } from "@geode/opengeodeweb-viewer/schema_types";
import type { DataId } from "@geode/opengeodeweb-microservice/schema_types";
import type { DataItem } from "@ogw_front/stores/data";
import type { GeodeObjectType } from "@geode/opengeodeweb-microservice/data_types";
import type { ModelComponentId } from "@ogw_front/types/identifiers";
import type { ViewerId } from "@ogw_front/stores/viewers";
import { consola } from "consola";

interface AttributeSource {
  target: MeshElement | ModelComponentTarget;
  kind: AttributeKind;
  componentIds?: ModelComponentId[];
}

interface SourceAttributes {
  source: AttributeSource;
  attributes: BackAttribute[];
}

interface FoundAttribute {
  target: MeshElement | ModelComponentTarget;
  kind: AttributeKind;
  attribute: BackAttribute;
  componentIds?: ModelComponentId[];
}

interface FindAttributeArgs {
  id: DataId;
  name: AttributeName;
  target?: TargetName;
  location?: AttributeKind | AttributeKind[];
  componentIds?: ModelComponentId[];
}

function meshAttributeSources(
  geodeObjectType: GeodeObjectType,
  targets: MeshElement[],
): AttributeSource[] {
  return targets.flatMap((target) =>
    meshAttributeKinds(geodeObjectType, target).map((kind) => ({ target, kind })),
  );
}

function modelAttributeSources(
  target: ModelComponentTarget,
  componentIds: ModelComponentId[],
): AttributeSource[] {
  return MODEL_COMPONENT_KINDS[target].map((kind) => ({ target, kind, componentIds }));
}

function settledAttributes(
  result: PromiseSettledResult<BackAttribute[]> | undefined,
  dataId: DataId,
  kind: AttributeKind,
): BackAttribute[] {
  if (result?.status === "fulfilled") {
    return result.value;
  }
  consola.warn(
    `[CONTROLLER] ${kind} attributes of ${dataId} are unavailable`,
    errorMessage(result?.reason),
  );
  return [];
}

function requestKey({ kind, componentIds }: AttributeSource): string {
  return `${kind}|${componentIds?.join(",") ?? ""}`;
}

// Mesh elements share their vertex attributes: each kind and component set is requested once
async function fetchSourceAttributes(
  dataId: DataId,
  sources: AttributeSource[],
): Promise<SourceAttributes[]> {
  const requests = new Map(sources.map((source) => [requestKey(source), source] as const));
  const results = await Promise.allSettled(
    [...requests.values()].map(async ({ kind, componentIds }) => {
      const attributes = await fetchAttributes(dataId, kind, componentIds);
      return attributes;
    }),
  );
  const attributesByKey = new Map(
    [...requests.entries()].map(
      ([key, { kind }], index) => [key, settledAttributes(results[index], dataId, kind)] as const,
    ),
  );
  return sources.map((source) => ({
    source,
    attributes: attributesByKey.get(requestKey(source)) ?? [],
  }));
}

function meshSearchSources(
  item: DataItem,
  { target, componentIds }: FindAttributeArgs,
  viewerId: ViewerId,
): AttributeSource[] {
  if (componentIds !== undefined) {
    throw new ControllerError(
      "componentIds only applies to model corners, lines, surfaces, blocks",
    );
  }
  const available = meshTargetsOf(item.data_id, viewerId);
  if (target !== undefined && !available.some((element) => element === target)) {
    throw new ControllerError(
      `"${target}" is not available on "${item.name}"; available: ${available.join(", ")}`,
    );
  }
  const targets = TARGET_PRIORITY.mesh.filter(
    (element) => element === target || (target === undefined && available.includes(element)),
  );
  return meshAttributeSources(item.geode_object_type, targets);
}

async function modelSearchSources(
  item: DataItem,
  { target, componentIds }: FindAttributeArgs,
): Promise<AttributeSource[]> {
  if (target === undefined) {
    if (componentIds !== undefined) {
      throw new ControllerError("componentIds needs a target: corners, lines, surfaces or blocks");
    }
    const targets = await Promise.all(
      TARGET_PRIORITY.model.map(async (component) => ({
        component,
        ids: await modelComponentGeodeIds(item.data_id, component),
      })),
    );
    return targets
      .filter(({ ids }) => ids.length > 0)
      .flatMap(({ component, ids }) => modelAttributeSources(component, ids));
  }
  if (!isModelComponentTarget(target)) {
    throw new ControllerError(
      `Model attributes are on corners, lines, surfaces or blocks, not "${target}"`,
    );
  }
  return modelAttributeSources(target, await resolveComponentIds(item, target, componentIds));
}

// Elements sharing vertex attributes list them once, under the first element searched
function availableAttributes(sourceAttributes: SourceAttributes[]): string {
  const listed = new Set<string>();
  const groups = sourceAttributes
    .filter(({ source, attributes }) => {
      const key = requestKey(source);
      if (attributes.length === 0 || listed.has(key)) {
        return false;
      }
      listed.add(key);
      return true;
    })
    .map(
      ({ source, attributes }) =>
        `${source.target}/${source.kind}: ${[...new Set(attributes.map(({ attribute_name }) => attribute_name))].join(", ")}`,
    );
  if (groups.length === 0) {
    return "none";
  }
  return groups.join("; ");
}

function matchesLocation(
  location: AttributeKind | AttributeKind[] | undefined,
  kind: AttributeKind,
): boolean {
  if (location === undefined) {
    return true;
  }
  if (Array.isArray(location)) {
    return location.includes(kind);
  }
  return location === kind;
}

async function findAttribute(args: FindAttributeArgs, viewerId: ViewerId): Promise<FoundAttribute> {
  const item = await getDataItem(args.id);
  if (isImage(item)) {
    throw new ControllerError(`"${item.name}" is an image: images have no attributes`);
  }
  let sources: AttributeSource[] = [];
  if (isModel(item)) {
    sources = await modelSearchSources(item, args);
  } else {
    sources = meshSearchSources(item, args, viewerId);
  }
  const sourceAttributes = await fetchSourceAttributes(item.data_id, sources);
  for (const { source, attributes } of sourceAttributes) {
    const attribute = attributes.find(({ attribute_name }) => attribute_name === args.name);
    if (attribute !== undefined && matchesLocation(args.location, source.kind)) {
      return { ...source, attribute };
    }
  }
  throw new ControllerError(
    `Attribute "${args.name}" not found on "${item.name}". Available: ${availableAttributes(sourceAttributes)}`,
  );
}

export { fetchSourceAttributes, findAttribute, meshAttributeSources, modelAttributeSources };
export type { AttributeSource, FindAttributeArgs, FoundAttribute, SourceAttributes };
