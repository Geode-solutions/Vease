// Third party imports
import type { DataId } from "@geode/opengeodeweb-microservice/schema_types";
import { useDataStore } from "@ogw_front/stores/data";
import { useTreeviewStore } from "@ogw_front/stores/treeview";
import { useViewersStore } from "@ogw_front/stores/viewers";
import { viewersShowing } from "@ogw_front/utils/reload_object";

// Local imports
import { getDataStyleStore, getHybridViewerStore } from "@vease/utils/external_stores";
import type { DataName } from "@ogw_front/types/data";

// The data leaves the project, so every viewer that shows it drops it: no viewer keeps a reference to a deleted data
async function deleteData(dataId: DataId): Promise<void> {
  const dataStore = useDataStore();
  const viewersStore = useViewersStore();
  const viewerIds = viewersShowing([dataId]);
  await dataStore.deregisterObject(dataId);
  await dataStore.deleteItem(dataId);
  for (const viewerId of viewerIds) {
    getHybridViewerStore(viewerId).removeItem(dataId);
    const treeviewStore = useTreeviewStore(viewerId);
    treeviewStore.removeItem(dataId);
    treeviewStore.closeView(dataId);
    viewersStore.contents[viewerId] = (viewersStore.contents[viewerId] ?? []).filter(
      (shownId) => shownId !== dataId,
    );
  }
}

async function renameData(dataId: DataId, name: DataName): Promise<void> {
  await useDataStore().updateItem(dataId, { name });
  for (const viewerId of viewersShowing([dataId])) {
    useTreeviewStore(viewerId).renameItem(dataId, name);
  }
}

// Hidden data leaves the tree, so the visibility flag, the style and the tree change together
async function setDataVisibility(dataId: DataId, visible: boolean): Promise<void> {
  const dataStore = useDataStore();
  const item = await dataStore.item(dataId);
  const changed = item.visible !== visible;
  if (changed) {
    await dataStore.updateItem(dataId, { visible });
  }
  const viewerIds = viewersShowing([dataId]);
  await Promise.all(
    viewerIds.map(async (viewerId) => {
      await getDataStyleStore(viewerId).setVisibility(dataId, visible);
    }),
  );
  if (!changed) {
    return;
  }
  for (const viewerId of viewerIds) {
    const treeviewStore = useTreeviewStore(viewerId);
    if (visible) {
      treeviewStore.addItem(
        item.geode_object_type,
        item.name,
        dataId,
        item.geode_id,
        item.viewer_object_type,
      );
    } else {
      treeviewStore.removeItem(dataId);
    }
  }
}

export { deleteData, renameData, setDataVisibility };
