// Third party imports
import type {
  AttributeName,
  AttributeRangeMaximum,
  AttributeRangeMinimum,
} from "@geode/opengeodeweb-viewer/schema_types";
import { type DataItem, useDataStore } from "@ogw_front/stores/data";
import type { AttributeTimeValue } from "@ogw_front/types/attribute";
import type { Count } from "@ogw_front/types/ui";
import type { DataId } from "@geode/opengeodeweb-microservice/schema_types";
import { MESH_ELEMENT_KINDS as ELEMENT_KIND_BY_MESH_TYPE } from "@ogw_front/utils/attributes";
import type { GeodeObjectType } from "@geode/opengeodeweb-microservice/data_types";
import type { ModelComponentId } from "@ogw_front/types/identifiers";
import type { ViewerId } from "@ogw_front/stores/viewers";
import back_schemas from "@geode/opengeodeweb-back/opengeodeweb_back_typed_schemas.js";

// Local imports
import { type ApiSchema, getBackStore, getDataStyleStore } from "@vease/utils/external_stores";
import { ControllerError } from "@vease/utils/controller/errors";

type MeshElement = "points" | "edges" | "cells" | "polygons" | "polyhedra";
type ModelComponentTarget = "corners" | "lines" | "surfaces" | "blocks";
type ModelWholeTarget = "points" | "edges";
type AttributeKind = "vertex" | "edge" | "cell" | "polygon" | "polyhedron";
// What a command targets on a data, as the tool names it: a mesh element ("points", "polygons"...) or a model component type ("surfaces", "blocks"...)
type TargetName = string;

interface BackAttribute {
  attribute_name: AttributeName;
  nb_items: Count;
  min_value?: AttributeRangeMinimum;
  max_value?: AttributeRangeMaximum;
  min_values?: AttributeRangeMinimum[];
  max_values?: AttributeRangeMaximum[];
  no_data?: boolean;
  time_steps?: AttributeTimeValue[];
}

// Every kind an element can carry; a given mesh type only has some of them, so read them through meshAttributeKinds
const MESH_ELEMENT_ATTRIBUTE_KINDS: Readonly<Record<MeshElement, readonly AttributeKind[]>> = {
  points: ["vertex"],
  edges: ["edge", "vertex"],
  cells: ["cell", "vertex"],
  polygons: ["polygon", "vertex"],
  polyhedra: ["polyhedron", "vertex"],
};

const MODEL_COMPONENT_KINDS: Record<ModelComponentTarget, AttributeKind[]> = {
  corners: ["vertex"],
  lines: ["edge", "vertex"],
  surfaces: ["polygon", "vertex"],
  blocks: ["polyhedron", "vertex"],
};

const MODEL_COMPONENT_TYPE: Record<ModelComponentTarget, "Corner" | "Line" | "Surface" | "Block"> =
  {
    corners: "Corner",
    lines: "Line",
    surfaces: "Surface",
    blocks: "Block",
  };

const MODEL_COMPONENT_TARGETS: ModelComponentTarget[] = ["corners", "lines", "surfaces", "blocks"];

const TARGET_PRIORITY: { mesh: MeshElement[]; model: ModelComponentTarget[] } = {
  mesh: ["polyhedra", "cells", "polygons", "edges", "points"],
  model: ["blocks", "surfaces", "lines", "corners"],
};

const backSchemas = back_schemas.opengeodeweb_back;

const MESH_ATTRIBUTE_SCHEMAS: Record<AttributeKind, ApiSchema> = {
  vertex: backSchemas.vertex_attribute_names,
  edge: backSchemas.edge_attribute_names,
  cell: backSchemas.cell_attribute_names,
  polygon: backSchemas.polygon_attribute_names,
  polyhedron: backSchemas.polyhedron_attribute_names,
};

const MODEL_COMPONENT_ATTRIBUTE_SCHEMAS: Partial<Record<AttributeKind, ApiSchema>> = {
  vertex: backSchemas.model_component_vertex_attribute_names,
  edge: backSchemas.model_component_edge_attribute_names,
  polygon: backSchemas.model_component_polygon_attribute_names,
  polyhedron: backSchemas.model_component_polyhedron_attribute_names,
};

function isModelComponentTarget(target: TargetName): target is ModelComponentTarget {
  return Object.hasOwn(MODEL_COMPONENT_TYPE, target);
}

function isMeshElement(key: string): key is MeshElement {
  return Object.hasOwn(MESH_ELEMENT_ATTRIBUTE_KINDS, key);
}

function meshTargetsOf(meshId: DataId, viewerId: ViewerId): MeshElement[] {
  return Object.keys(getDataStyleStore(viewerId).getStyle(meshId)).filter((key) =>
    isMeshElement(key),
  );
}

// The back rejects an element kind the mesh type does not have (e.g. edge attributes of a surface)
function meshAttributeKinds(
  geodeObjectType: GeodeObjectType,
  target: MeshElement,
): AttributeKind[] {
  const elementKind = ELEMENT_KIND_BY_MESH_TYPE[geodeObjectType];
  return MESH_ELEMENT_ATTRIBUTE_KINDS[target].filter(
    (kind) => kind === "vertex" || kind === elementKind,
  );
}

async function modelComponentGeodeIds(
  modelId: DataId,
  target: ModelComponentTarget,
): Promise<ModelComponentId[]> {
  const geodeIds = await useDataStore().getMeshComponentGeodeIds(
    modelId,
    MODEL_COMPONENT_TYPE[target],
  );
  return geodeIds;
}

// Without target, the ids may be components of any type, as for a camera focus
async function resolveComponentIds(
  item: DataItem,
  target: ModelComponentTarget | undefined,
  componentIds: ModelComponentId[] | undefined,
): Promise<ModelComponentId[]> {
  let targets = MODEL_COMPONENT_TARGETS;
  if (target !== undefined) {
    targets = [target];
  }
  const knownIds = await Promise.all(
    targets.map(async (component) => {
      const ids = await modelComponentGeodeIds(item.data_id, component);
      return ids;
    }),
  );
  const geodeIds = knownIds.flat();
  if (geodeIds.length === 0) {
    throw new ControllerError(`"${item.name}" has no ${target ?? "components"}`);
  }
  if (componentIds === undefined) {
    return geodeIds;
  }
  const unknownIds = componentIds.filter((componentId) => !geodeIds.includes(componentId));
  if (unknownIds.length > 0) {
    throw new ControllerError(
      `"${item.name}" has no ${target ?? "component"} with geode id ${unknownIds.join(", ")}; read vease://data/${item.data_id} for its components`,
    );
  }
  return componentIds;
}

// Geode component ids belong to one model: they cannot be spread over several data
function checkComponentIdsOwner(ids: DataId[], componentIds: ModelComponentId[] | undefined): void {
  if (componentIds !== undefined && ids.length > 1) {
    throw new ControllerError("componentIds belong to one model: give a single id with them");
  }
}

async function getDataItem(dataId: DataId): Promise<DataItem> {
  try {
    return await useDataStore().item(dataId);
  } catch (error) {
    if (error instanceof Error && error.message === `Item not found: ${dataId}`) {
      throw new ControllerError(
        `No data with id "${dataId}"; read vease://data for the loaded data`,
      );
    }
    throw error;
  }
}

function hasAttributes(response: unknown): response is { attributes: BackAttribute[] } {
  return (
    typeof response === "object" &&
    response !== null &&
    "attributes" in response &&
    Array.isArray(response.attributes)
  );
}

async function fetchAttributes(
  dataId: DataId,
  kind: AttributeKind,
  componentIds?: ModelComponentId[],
): Promise<BackAttribute[]> {
  const schema =
    componentIds === undefined
      ? MESH_ATTRIBUTE_SCHEMAS[kind]
      : MODEL_COMPONENT_ATTRIBUTE_SCHEMAS[kind];
  if (schema === undefined) {
    throw new ControllerError(`Model components have no ${kind} attributes`);
  }
  const params: { id: DataId; component_ids?: ModelComponentId[] } = { id: dataId };
  if (componentIds !== undefined) {
    params.component_ids = componentIds;
  }
  const response = await getBackStore().request({ schema, params });
  return hasAttributes(response) ? response.attributes : [];
}

export {
  MESH_ELEMENT_ATTRIBUTE_KINDS,
  MODEL_COMPONENT_KINDS,
  MODEL_COMPONENT_TARGETS,
  MODEL_COMPONENT_TYPE,
  TARGET_PRIORITY,
  checkComponentIdsOwner,
  fetchAttributes,
  getDataItem,
  isModelComponentTarget,
  meshAttributeKinds,
  meshTargetsOf,
  modelComponentGeodeIds,
  resolveComponentIds,
};
export type {
  AttributeKind,
  BackAttribute,
  MeshElement,
  ModelComponentTarget,
  ModelWholeTarget,
  TargetName,
};
