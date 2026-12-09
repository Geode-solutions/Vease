// Third party imports
import type { DataItem } from "@ogw_front/stores/data";
import back_schemas from "@geode/opengeodeweb-back/opengeodeweb_back_schemas.json";

// Local imports
import type { RequestArgs } from "@vease_tests/utils/controller_handlers";

// Data and back answers of the filter controller handler tests

const backSchemas = back_schemas.opengeodeweb_back;

const MESH: DataItem = {
  data_id: "mesh-1",
  geode_id: "geode-1",
  name: "surface",
  viewer_object_type: "mesh",
  geode_object_type: "PolygonalSurface3D",
  visible: true,
  created_at: "2026-10-09",
};

const VERTEX_SCHEMA_ID = backSchemas.vertex_attribute_names.$id;
const OTHER: DataItem = { ...MESH, data_id: "mesh-2", name: "other" };
const DEPTH_MAX = 10;
const OTHER_DEPTH_MAX = 20;
const DEPTH = { attribute_name: "depth", nb_items: 1, min_value: 0, max_value: DEPTH_MAX };

// Back answers for thresholds over several data, keyed by data id then by attribute schema
const DEPTH_UP_TO: Record<string, number> = {
  [MESH.data_id]: DEPTH_MAX,
  [OTHER.data_id]: OTHER_DEPTH_MAX,
};
const DEPTH_ON: Record<string, string> = {
  [MESH.data_id]: backSchemas.polygon_attribute_names.$id,
  [OTHER.data_id]: VERTEX_SCHEMA_ID,
};

async function depthUpToPerData({ params }: RequestArgs): Promise<unknown> {
  await Promise.resolve();
  return { attributes: [{ ...DEPTH, max_value: DEPTH_UP_TO[String(params?.id)] }] };
}

async function depthOnMeshOnly({ params }: RequestArgs): Promise<unknown> {
  await Promise.resolve();
  return { attributes: [DEPTH].filter(() => params?.id === MESH.data_id) };
}

async function depthOnPolygonsOfMeshAndVerticesOfOther({
  schema,
  params,
}: RequestArgs): Promise<unknown> {
  await Promise.resolve();
  return { attributes: [DEPTH].filter(() => DEPTH_ON[String(params?.id)] === schema.$id) };
}

export {
  DEPTH,
  DEPTH_MAX,
  MESH,
  OTHER,
  OTHER_DEPTH_MAX,
  VERTEX_SCHEMA_ID,
  depthOnMeshOnly,
  depthOnPolygonsOfMeshAndVerticesOfOther,
  depthUpToPerData,
};
