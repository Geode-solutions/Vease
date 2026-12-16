// Third party imports
import type { LegacyDataId } from "@ogw_front/utils/legacy_data_id";
import type { NewDataItem } from "@ogw_front/stores/data";
import back_schemas from "@geode/opengeodeweb-back/opengeodeweb_back_typed_schemas.js";
import { importItem } from "@ogw_front/utils/import_workflow";
import { useCrsStore } from "@ogw_front/stores/crs";

// Local imports
import { curveEdges, singlePolygon } from "@vease/utils/create_geometry";
import { ControllerError } from "@vease/utils/controller/errors";
import type { Count } from "@ogw_front/types/ui";
import type { DataId } from "@geode/opengeodeweb-microservice/schema_types";
import type { DataName } from "@ogw_front/types/data";
import { getBackStore } from "@vease/utils/external_stores";
import { renderEveryViewer } from "@ogw_front/utils/render_every_viewer";

type DataKind = "point" | "curve" | "surface";
type Coordinates = [number, number, number];

interface CreateDataParams {
  kind: DataKind;
  name: DataName;
  points: Coordinates[];
  closed?: boolean;
}

const createSchemas = back_schemas.opengeodeweb_back.create;

const SCHEMAS = {
  point: createSchemas.point_set,
  curve: createSchemas.edged_curve,
  surface: createSchemas.polygonal_surface,
};

const MIN_POINTS: Record<DataKind, number> = { point: 1, curve: 2, surface: 3 };

function additionalParams(
  kind: DataKind,
  count: Count,
  closed: boolean,
): Record<string, number[][]> {
  if (kind === "curve") {
    return { edges: curveEdges(count, closed) };
  }
  if (kind === "surface") {
    return { polygons: singlePolygon(count) };
  }
  return {};
}

async function createData(params: unknown): Promise<{ id: DataId; name: DataName }> {
  // oxlint-disable-next-line no-unsafe-type-assertion -- params are validated by the route schema
  const { kind, name, points, closed = false } = params as CreateDataParams;
  if (points.length < MIN_POINTS[kind]) {
    throw new ControllerError(`A ${kind} needs at least ${MIN_POINTS[kind]} points`);
  }
  const { projectCrs } = useCrsStore();
  const item = await getBackStore().request({
    schema: SCHEMAS[kind],
    params: {
      name,
      points: points.map(([x, y, z]) => ({ x, y, z })),
      ...additionalParams(kind, points.length, closed),
      // The points are given in the project CRS
      ...(projectCrs !== undefined && { crs: projectCrs }),
    },
  });
  // oxlint-disable-next-line no-unsafe-type-assertion -- trusted API boundary; response shape matches NewDataItem, except for its legacy id.
  const created = item as LegacyDataId<NewDataItem>;
  await importItem(created);
  await renderEveryViewer();
  return { id: created.id, name: created.name ?? name };
}

export { createData };
