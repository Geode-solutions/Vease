<script setup lang="ts">
import { getInfraStore } from "@vease/utils/external_stores";
import { useAuth } from "@vease/composables/auth";
import { useCloudProjectStore } from "@vease/stores/cloud_project";
import { useSaveCloudProject } from "@vease/composables/save_cloud_project";

// An entry was chosen: the menu closes
interface Emits {
  select: [];
}
const emit = defineEmits<Emits>();

const { isUserAuthenticated } = useAuth();
const infraStore = getInfraStore();
const cloudProjectStore = useCloudProjectStore();
const { saveOpenProject } = useSaveCloudProject();

const canSave = computed(() => infraStore.microservices_connected && !cloudProjectStore.saving);

function openDialog(dialog: "open" | "share"): void {
  emit("select");
  cloudProjectStore.dialog = dialog;
}

function saveToCloud(): void {
  emit("select");
  void saveOpenProject();
}
</script>

<template>
  <template v-if="isUserAuthenticated">
    <v-list-item
      prepend-icon="ph-cloud-arrow-down"
      title="Open from cloud"
      class="rounded-md"
      data-testid="openCloudProjectButton"
      :disabled="cloudProjectStore.saving"
      @click="openDialog('open')"
    />
    <v-list-item
      prepend-icon="ph-cloud-arrow-up"
      title="Save to cloud"
      class="rounded-md"
      data-testid="saveCloudProjectButton"
      :disabled="!canSave"
      @click="saveToCloud()"
    />
    <v-list-item
      v-if="cloudProjectStore.current?.level === 'owner'"
      prepend-icon="ph-share-network"
      title="Share"
      class="rounded-md"
      data-testid="shareCloudProjectButton"
      :disabled="cloudProjectStore.saving"
      @click="openDialog('share')"
    />
  </template>
</template>
