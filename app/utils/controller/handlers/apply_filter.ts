// Third party imports
import { attributeArrayName, getAttributeRange } from "@ogw_front/utils/attributes";
import type { SliceAxis } from "@ogw_front/utils/slice";
import type { ViewerId } from "@ogw_front/stores/viewers";
import { requireInEveryViewer } from "@ogw_front/utils/every_viewer";

// Local imports
import type {
  AttributeItem,
  AttributeName,
  AttributeRangeMaximum,
  AttributeRangeMinimum,
} from "@geode/opengeodeweb-viewer/schema_types";
import { type AttributeKind, getDataItem } from "@vease/utils/controller/targets";
import { ControllerError, need } from "@vease/utils/controller/errors";
import { type FoundAttribute, findAttribute } from "@vease/utils/controller/attributes";
import { checkRange, resolveItem } from "@vease/utils/controller/attribute_range";
import type { Coordinates } from "@ogw_front/types/geometry";
import type { DataId } from "@geode/opengeodeweb-microservice/schema_types";
import type { FilterFactor } from "@ogw_front/types/ui";
import type { SliceLayer } from "@ogw_front/composables/clipping_slices";
import { getHybridViewerStore } from "@vease/utils/external_stores";

type ThresholdLocation = AttributeKind | "point";

interface ApplyFilterParams {
  ids: DataId[];
  remove?: boolean;
  factor?: FilterFactor;
  slices?: { axis: SliceAxis; index: SliceLayer }[];
  planes?: { origin: Coordinates; normal: Coordinates }[];
  attribute?: AttributeName;
  location?: ThresholdLocation;
  item?: AttributeItem;
  minimum?: AttributeRangeMinimum;
  maximum?: AttributeRangeMaximum;
}

type HybridViewerStore = ReturnType<typeof getHybridViewerStore>;

const DEFAULT_SHRINK_FACTOR = 0.8;
const NO_SHRINK_FACTOR = 1;
const DEFAULT_EXPLODE_FACTOR = 0.2;
const NO_EXPLODE_FACTOR = 0;
// A time series is thresholded on its first step, the one the attribute selector starts on
const FIRST_TIME_STEP = 0;
// The viewer speaks of point and cell: cell stands for any element that is not a vertex
const THRESHOLD_LOCATIONS: Record<ThresholdLocation, AttributeKind | AttributeKind[]> = {
  vertex: "vertex",
  point: "vertex",
  edge: "edge",
  cell: ["edge", "cell", "polygon", "polyhedron"],
  polygon: "polygon",
  polyhedron: "polyhedron",
};

type Applied = Record<string, unknown>;
type FilterHandler = (
  params: ApplyFilterParams,
  store: HybridViewerStore,
  viewerId: ViewerId,
) => Promise<Applied>;

async function shrink(params: ApplyFilterParams, store: HybridViewerStore): Promise<Applied> {
  const factor =
    params.remove === true ? NO_SHRINK_FACTOR : (params.factor ?? DEFAULT_SHRINK_FACTOR);
  await store.setShrink(params.ids, factor);
  return { factor };
}

async function explode(params: ApplyFilterParams, store: HybridViewerStore): Promise<Applied> {
  const factor =
    params.remove === true ? NO_EXPLODE_FACTOR : (params.factor ?? DEFAULT_EXPLODE_FACTOR);
  await store.setExplode(params.ids, factor);
  return { factor };
}

async function slice(params: ApplyFilterParams, store: HybridViewerStore): Promise<Applied> {
  let slices: { axis: SliceAxis; index: SliceLayer }[] = [];
  if (params.remove !== true) {
    slices = need("slice", "slices", params.slices);
  }
  const maxIndices = await store.setSlice(params.ids, slices);
  return { maxIndices };
}

async function clip(params: ApplyFilterParams, store: HybridViewerStore): Promise<Applied> {
  let planes: { origin: Coordinates; normal: Coordinates }[] = [];
  if (params.remove !== true) {
    planes = need("clip", "planes", params.planes);
  }
  await store.setClippingPlanes(params.ids, planes);
  return {};
}

function viewerLocation({ kind }: FoundAttribute): "point" | "cell" {
  return kind === "vertex" ? "point" : "cell";
}

function isTimeSeries({ attribute }: FoundAttribute): boolean {
  return (attribute.time_steps?.length ?? 0) > 0;
}

// One threshold request carries a single array name and location for every id
function checkSameArray(
  name: AttributeName,
  first: FoundAttribute,
  others: FoundAttribute[],
): void {
  if (others.some((found) => viewerLocation(found) !== viewerLocation(first))) {
    throw new ControllerError(
      `"${name}" is on points for some data and on cells for others; threshold them separately`,
    );
  }
  if (others.some((found) => isTimeSeries(found) !== isTimeSeries(first))) {
    throw new ControllerError(
      `"${name}" is a time series for some data only; threshold them separately`,
    );
  }
}

// The default range spans every id, so that no data loses elements it holds
function defaultRange(
  founds: FoundAttribute[],
  item: AttributeItem,
): { min: AttributeRangeMinimum; max: AttributeRangeMaximum } {
  const ranges = founds.map(({ attribute }) => getAttributeRange(attribute, item));
  return {
    min: Math.min(...ranges.map(({ min }) => min)),
    max: Math.max(...ranges.map(({ max }) => max)),
  };
}

async function threshold(
  params: ApplyFilterParams,
  store: HybridViewerStore,
  viewerId: ViewerId,
): Promise<Applied> {
  const { ids, minimum, maximum } = params;
  if (params.remove === true) {
    await store.setThreshold(ids, []);
    return {};
  }
  const name = need("threshold", "attribute", params.attribute);
  checkRange(minimum, maximum);
  const location = params.location === undefined ? undefined : THRESHOLD_LOCATIONS[params.location];
  const founds = await Promise.all(
    ids.map(async (dataId) => {
      const found = await findAttribute({ id: dataId, name, location }, viewerId);
      return found;
    }),
  );
  const [first, ...others] = founds;
  if (first === undefined) {
    throw new ControllerError("threshold needs at least one id");
  }
  checkSameArray(name, first, others);
  const [item = 0] = founds.map((found) => resolveItem(params.item, found.attribute));
  const range = defaultRange(founds, item);
  const bounds = { item, minimum: minimum ?? range.min, maximum: maximum ?? range.max };
  await store.setThreshold(ids, [
    {
      name: attributeArrayName(name, isTimeSeries(first) ? FIRST_TIME_STEP : undefined),
      location: viewerLocation(first),
      ...bounds,
    },
  ]);
  return { attribute: name, location: first.kind, ...bounds };
}

// Every filter command checks all its ids exist before touching the viewer
function filterCommand(filter: FilterHandler): (params: unknown) => Promise<Applied> {
  return async (params) => {
    // oxlint-disable-next-line no-unsafe-type-assertion -- params are validated by the route schema
    const request = params as ApplyFilterParams;
    await Promise.all(
      request.ids.map(async (dataId) => {
        await getDataItem(dataId);
      }),
    );
    const applied = await requireInEveryViewer(async (viewerId) => {
      const result = await filter(request, getHybridViewerStore(viewerId), viewerId);
      return result;
    });
    return { ids: request.ids, ...applied };
  };
}

const applyShrink = filterCommand(shrink);
const applyExplode = filterCommand(explode);
const applySlice = filterCommand(slice);
const applyClip = filterCommand(clip);
const applyThreshold = filterCommand(threshold);

export { applyClip, applyExplode, applyShrink, applySlice, applyThreshold };
