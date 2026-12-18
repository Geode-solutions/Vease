<script setup lang="ts">
import DataManagerHeader from "@vease/components/datamanager/DataManagerHeader.vue";
import DataTable from "@vease/components/datamanager/DataTable.vue";
import DeleteDialog from "@ogw_front/components/DeleteDialog.vue";
import PageHeader from "@vease/components/Layout/PageHeader.vue";
import RenameDialog from "@vease/components/datamanager/RenameDialog.vue";

import { type DataItem, useDataStore } from "@ogw_front/stores/data";
import { deleteData, renameData, setDataVisibility } from "@vease/utils/data_actions";
import { useEventListener, useMagicKeys, whenever } from "@vueuse/core";
import type { DataName } from "@ogw_front/types/data";
import type { Message } from "@ogw_front/types/ui";
import { getHybridViewerStore } from "@vease/utils/external_stores";
import { useCrsStore } from "@ogw_front/stores/crs";
import { useUserInterfaceStore } from "@vease/stores/user_interface";
import { viewersShowing } from "@ogw_front/utils/reload_object";

interface Props {
  compact?: boolean;
}
const { compact = false } = defineProps<Props>();

const userInterfaceStore = useUserInterfaceStore();
const dataStore = useDataStore();
const crsStore = useCrsStore();

const search = ref("");
const viewMode = ref("list");
const activeTab = ref("data");
// The tab of an extension that gets disabled is hidden: the data tab is shown instead
watch(
  () => userInterfaceStore.activeDataManagerTabs,
  (tabs) => {
    if (activeTab.value !== "data" && !tabs.some(({ id }) => id === activeTab.value)) {
      activeTab.value = "data";
    }
  },
);
const selectedIds = ref<DataItem[]>([]);

const deleteSelectedDialog = ref(false);
const deleteSingleDialog = ref(false);
const itemToDelete = ref<DataItem | undefined>(undefined);
const renameDialog = ref(false);
const itemToRename = ref<DataItem | undefined>(undefined);
const newItemName = ref("");

const snackbar = reactive({ show: false, text: "", color: "success" });
const headerRef = useTemplateRef("headerRef");

function showFeedback(text: Message, color = "success"): void {
  snackbar.text = text;
  snackbar.color = color;
  snackbar.show = true;
}

async function toggleVisibility(item: DataItem, targetVisible = !item.visible): Promise<void> {
  if (item.visible === targetVisible) {
    return;
  }
  await setDataVisibility(item.data_id, targetVisible);
  item.visible = targetVisible;
}

async function toggleSelectedVisibility(): Promise<void> {
  const targetItems = selectedIds.value.length > 0 ? selectedIds.value : dataStore.items;
  if (!targetItems || targetItems.length === 0) {
    return;
  }

  const anyVisible = targetItems.some((i) => i.visible);
  const targetVisible = !anyVisible;

  const promises = targetItems.map((item) => toggleVisibility(item, targetVisible));

  await Promise.all(promises);
  showFeedback(targetVisible ? "Visibility enabled" : "Visibility disabled");
}

function focusCamera(item: DataItem): void {
  // The data may be shown in several viewers: each one frames it
  for (const viewerId of viewersShowing([item.data_id])) {
    getHybridViewerStore(viewerId).focusCameraOnObject(item.data_id);
  }
}

function openRenameDialog(item: DataItem): void {
  itemToRename.value = item;
  newItemName.value = item.name;
  renameDialog.value = true;
}

async function confirmRename(newName: DataName): Promise<void> {
  const item = itemToRename.value;
  if (!newName || !item) {
    return;
  }
  try {
    item.name = newName;
    await renameData(item.data_id, newName);
    renameDialog.value = false;
    showFeedback("Renamed successfully");
  } catch (error) {
    showFeedback(`Failed to rename: ${error instanceof Error ? error.message : error}`, "error");
  }
}

async function isolateItem(item: DataItem): Promise<void> {
  const promises = dataStore.items.map(async (i) => {
    const visible = i.data_id === item.data_id;
    await setDataVisibility(i.data_id, visible);
    i.visible = visible;
  });
  await Promise.all(promises);
  focusCamera(item);
}

function confirmDelete(item: DataItem): void {
  itemToDelete.value = item;
  deleteSingleDialog.value = true;
}

async function executeDelete(): Promise<void> {
  const item = itemToDelete.value;
  if (!item) {
    return;
  }
  await deleteData(item.data_id);
  selectedIds.value = selectedIds.value.filter((selected) => selected.data_id !== item.data_id);
  deleteSingleDialog.value = false;
  showFeedback("Item deleted");
}

async function deleteSelected(): Promise<void> {
  const idsToDelete = selectedIds.value.map((selected) => selected.data_id);
  await Promise.all(
    idsToDelete.map(async (dataId) => {
      await deleteData(dataId);
    }),
  );
  selectedIds.value = [];
  deleteSelectedDialog.value = false;
  showFeedback("Selected items deleted");
}

const { delete: del } = useMagicKeys();
whenever(
  computed(() => del?.value ?? false),
  () => {
    if (["INPUT", "TEXTAREA"].includes(document.activeElement?.tagName ?? "")) {
      return;
    }
    if (selectedIds.value.length > 0) {
      deleteSelectedDialog.value = true;
    }
  },
);

useEventListener(document, "keydown", (event) => {
  if ((event.ctrlKey || event.metaKey) && (event.key === "k" || event.key === "K")) {
    event.preventDefault();
    headerRef.value?.focusSearch();
  }
});
</script>

<template>
  <v-container
    fluid
    :class="[
      'fill-height d-flex flex-column align-stretch overflow-hidden',
      compact ? 'pa-2' : 'pa-8',
    ]"
    style="min-height: 0"
  >
    <v-row no-gutters class="fill-height w-100" style="min-height: 0">
      <v-col class="d-flex flex-column fill-height overflow-hidden" style="min-height: 0">
        <PageHeader
          v-if="!compact"
          title="Data Manager"
          subtitle="Browse, search and manage the data of your project."
          class="mb-4"
        />
        <DataManagerHeader
          v-model:search-value="search"
          v-model:active-tab="activeTab"
          :tabs="userInterfaceStore.activeDataManagerTabs"
          :compact="compact"
          ref="headerRef"
          :class="compact ? 'mb-0' : 'mb-6'"
        />

        <v-window v-model="activeTab" class="flex-grow-1 overflow-hidden">
          <v-window-item
            value="data"
            :class="['fill-height overflow-hidden', compact ? 'px-0 py-2' : 'px-0 py-4']"
          >
            <DataTable
              v-if="viewMode === 'list'"
              v-model:selected-ids="selectedIds"
              :items="dataStore.items"
              :search="search"
              :compact="compact"
              @toggle-visibility="toggleVisibility"
              @toggle-visibility-selected="toggleSelectedVisibility"
              @focus-camera="focusCamera"
              @isolate="isolateItem"
              @rename="openRenameDialog"
              @crs="crsStore.requestCrsEdit"
              @delete="confirmDelete"
              @delete-selected="deleteSelectedDialog = true"
            />
          </v-window-item>

          <v-window-item
            v-for="tab in userInterfaceStore.activeDataManagerTabs"
            :key="tab.id"
            :value="tab.id"
            class="fill-height overflow-y-auto overflow-x-hidden pa-4"
          >
            <component :is="tab.component" v-bind="tab.props" :search="search" />
          </v-window-item>
        </v-window>
      </v-col>
    </v-row>

    <DeleteDialog v-model:show="deleteSingleDialog" :item="itemToDelete" @confirm="executeDelete" />

    <DeleteDialog
      v-model:show="deleteSelectedDialog"
      :selected-count="selectedIds.length"
      @confirm="deleteSelected"
    />

    <RenameDialog
      v-model:show="renameDialog"
      :item="itemToRename"
      :initial-name="newItemName"
      @confirm="confirmRename"
    />

    <v-snackbar v-model="snackbar.show" :color="snackbar.color" location="bottom right">{{
      snackbar.text
    }}</v-snackbar>
  </v-container>
</template>

<style scoped>
:deep(.v-window__container) {
  height: 100%;
  flex: 1 1 auto;
  min-height: 0;
}

:deep(.v-window-item) {
  display: flex;
  flex-direction: column;
  min-height: 0;
}

:deep(.v-window-item .v-data-table) {
  flex: 1 1 auto;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

:deep(.v-window-item .v-data-table > .v-table__wrapper) {
  flex: 1 1 auto;
  min-height: 0;
}
</style>
