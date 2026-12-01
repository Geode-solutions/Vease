// Third party imports
import type { DataId } from "@geode/opengeodeweb-microservice/schema_types";
import { scenesShowing } from "@ogw_front/utils/reload_object";
import { useDataStore } from "@ogw_front/stores/data";
import { useScenesStore } from "@ogw_front/stores/scenes";
import { useTreeviewStore } from "@ogw_front/stores/treeview";

// Local imports
import { getDataStyleStore, getHybridViewerStore } from "@vease/utils/external_stores";
import type { DataName } from "@ogw_front/types/data";

// The data leaves the project, so every scene that shows it drops it: no scene keeps a reference to a deleted data
async function deleteData(dataId: DataId): Promise<void> {
  const dataStore = useDataStore();
  const scenesStore = useScenesStore();
  const sceneIds = scenesShowing([dataId]);
  await dataStore.deregisterObject(dataId);
  await dataStore.deleteItem(dataId);
  for (const sceneId of sceneIds) {
    getHybridViewerStore(sceneId).removeItem(dataId);
    const treeviewStore = useTreeviewStore(sceneId);
    treeviewStore.removeItem(dataId);
    treeviewStore.closeView(dataId);
    scenesStore.contents[sceneId] = (scenesStore.contents[sceneId] ?? []).filter(
      (shownId) => shownId !== dataId,
    );
  }
}

async function renameData(dataId: DataId, name: DataName): Promise<void> {
  await useDataStore().updateItem(dataId, { name });
  for (const sceneId of scenesShowing([dataId])) {
    useTreeviewStore(sceneId).renameItem(dataId, name);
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
  const sceneIds = scenesShowing([dataId]);
  await Promise.all(
    sceneIds.map(async (sceneId) => {
      await getDataStyleStore(sceneId).setVisibility(dataId, visible);
    }),
  );
  if (!changed) {
    return;
  }
  for (const sceneId of sceneIds) {
    const treeviewStore = useTreeviewStore(sceneId);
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
