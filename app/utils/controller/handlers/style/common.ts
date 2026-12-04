// Third party imports
import type { DataItem } from "@ogw_front/stores/data";
import type { ViewerId } from "@ogw_front/stores/viewers";
import { requireInEveryViewer } from "@ogw_front/utils/every_viewer";

// Local imports
import { type MeshElement, getDataItem, meshTargetsOf } from "@vease/utils/controller/targets";
import { forEachData, withFailed } from "@vease/utils/controller/for_each_data";
import { getDataStyleStore, getHybridViewerStore } from "@vease/utils/external_stores";
import { ControllerError } from "@vease/utils/controller/errors";
import type { ControllerHandler } from "@vease/utils/controller/index";
import type { DataId } from "@geode/opengeodeweb-microservice/schema_types";

type StyleStore = ReturnType<typeof getDataStyleStore>;
// Each style command declares its own params, validated by its route schema
type StyleApply = (
  store: StyleStore,
  item: DataItem,
  params: never,
  viewerId: ViewerId,
) => Promise<unknown>;

// Styles every id of the request in every viewer, renders once per viewer and reports the ids that failed
function styleCommand(apply: StyleApply): ControllerHandler {
  return async (params) => {
    // oxlint-disable-next-line no-unsafe-type-assertion -- params are validated by the route schema
    const request = params as { ids: DataId[] };
    const result = await requireInEveryViewer(async (viewerId) => {
      const store = getDataStyleStore(viewerId);
      const { ids, failed } = await forEachData(request.ids, async (dataId) => {
        const item = await getDataItem(dataId);
        // oxlint-disable-next-line no-unsafe-type-assertion -- the apply of a command takes its route params
        await apply(store, item, request as never, viewerId);
      });
      await getHybridViewerStore(viewerId).remoteRender();
      return withFailed({ ids }, failed);
    });
    return result;
  };
}

const STYLE_ROUTES_OF = {
  image: "is an image; use the style/image routes",
  mesh: "is a mesh; use the style/mesh routes",
  model: "is a model; use the style/model routes",
} as const;

// Each viewer object type has its own style routes
function checkViewerObjectType(item: DataItem, expected: DataItem["viewer_object_type"]): void {
  if (item.viewer_object_type !== expected) {
    throw new ControllerError(`"${item.name}" ${STYLE_ROUTES_OF[item.viewer_object_type]}`);
  }
}

function checkImage(item: DataItem): void {
  checkViewerObjectType(item, "image");
}

function checkMesh(viewerId: ViewerId, item: DataItem, element?: MeshElement): void {
  checkViewerObjectType(item, "mesh");
  const available = meshTargetsOf(item.data_id, viewerId);
  if (element !== undefined && !available.includes(element)) {
    throw new ControllerError(
      `"${element}" is not available on "${item.name}"; available: ${available.join(", ")}`,
    );
  }
}

function checkModel(item: DataItem): void {
  checkViewerObjectType(item, "model");
}

export { type StyleStore, checkImage, checkMesh, checkModel, styleCommand };
