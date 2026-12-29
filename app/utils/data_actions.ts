// Third party imports
import { type DataItem, useDataStore } from "@ogw_front/stores/data";
import { type ViewerId, useViewersStore } from "@ogw_front/stores/viewers";
import type { DataId } from "@geode/opengeodeweb-microservice/schema_types";
import { useTreeviewStore } from "@ogw_front/stores/treeview";
import { viewersShowing } from "@ogw_front/utils/reload_object";

// Local imports
import type { DataName } from "@ogw_front/types/data";
import { getDataStyleStore } from "@vease/utils/external_stores";

// The data leaves the project, so every viewer that shows it drops it: no viewer keeps a reference to a deleted data
async function deleteData(dataId: DataId): Promise<void> {
  const dataStore = useDataStore();
  await dataStore.deregisterObject(dataId);
  await dataStore.deleteItem(dataId);
  await useViewersStore().removeData(dataId);
}

async function renameData(dataId: DataId, name: DataName): Promise<void> {
  await useDataStore().updateItem(dataId, { name });
  for (const viewerId of viewersShowing([dataId])) {
    useTreeviewStore(viewerId).renameItem(dataId, name);
  }
}

function isListed(dataId: DataId, viewerId: ViewerId): boolean {
  return useTreeviewStore(viewerId).items.some((group) =>
    group.children.some((child) => child.id === dataId),
  );
}

// Hidden data leaves the tree of the viewer, so its style and its tree change together
async function setVisibilityInViewer(
  item: DataItem,
  visible: boolean,
  viewerId: ViewerId,
): Promise<void> {
  const dataId = item.data_id;
  await getDataStyleStore(viewerId).setVisibility(dataId, visible);
  const treeviewStore = useTreeviewStore(viewerId);
  if (!visible) {
    treeviewStore.removeItem(dataId);
  } else if (!isListed(dataId, viewerId)) {
    treeviewStore.addItem(
      item.geode_object_type,
      item.name,
      dataId,
      item.geode_id,
      item.viewer_object_type,
    );
    // The row is added as loading, but the viewer never dropped the data
    await treeviewStore.untilLoaded(dataId, Promise.resolve());
  }
}

// Shows or hides the data in the given viewers, by default every viewer that shows it. The visibility flag of the
// Data is shared by the viewers: it stays on as long as the tree of one of them lists the data
async function setDataVisibility(
  dataId: DataId,
  visible: boolean,
  viewerIds: ViewerId[] = viewersShowing([dataId]),
): Promise<void> {
  const dataStore = useDataStore();
  const item = await dataStore.item(dataId);
  await Promise.all(
    viewerIds.map(async (viewerId) => {
      await setVisibilityInViewer(item, visible, viewerId);
    }),
  );
  const visibleSomewhere =
    visible || viewersShowing([dataId]).some((viewerId) => isListed(dataId, viewerId));
  if (item.visible !== visibleSomewhere) {
    await dataStore.updateItem(dataId, { visible: visibleSomewhere });
  }
}

export { deleteData, renameData, setDataVisibility };
