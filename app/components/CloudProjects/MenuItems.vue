<script setup lang="ts">
import FeatureTooltip from "@ogw_front/components/FeatureTooltip.vue";
import { getInfraStore } from "@vease/utils/external_stores";
import { useCloudProjectStore } from "@vease/stores/cloud_project";
import { useSaveCloudProject } from "@vease/composables/save_cloud_project";

// An entry was chosen: the menu closes
interface Emits {
  select: [];
}
const emit = defineEmits<Emits>();

const infraStore = getInfraStore();
const cloudProjectStore = useCloudProjectStore();
const { saveOpenProject } = useSaveCloudProject();

const canSave = computed(() => infraStore.microservices_connected && !cloudProjectStore.saving);

// The feature search clicks the entries too, even a disabled one
function choose(action: () => void): void {
  if (cloudProjectStore.saving) {
    return;
  }
  emit("select");
  action();
}

function openFromCloud(): void {
  cloudProjectStore.dialog = "open";
}

function shareOpenProject(): void {
  cloudProjectStore.shared = cloudProjectStore.current;
  cloudProjectStore.dialog = "share";
}

function saveToCloud(): void {
  void saveOpenProject();
}
</script>

<template>
  <v-list-item
    prepend-icon="ph-cloud-arrow-down"
    title="Open from cloud"
    class="rounded-md"
    data-testid="openCloudProjectButton"
    :disabled="cloudProjectStore.saving"
    @click="choose(openFromCloud)"
  >
    <FeatureTooltip feature="project.openFromCloud" icon="ph-cloud-arrow-down" location="right" />
  </v-list-item>
  <v-list-item
    prepend-icon="ph-cloud-arrow-up"
    title="Save to cloud"
    class="rounded-md"
    data-testid="saveCloudProjectButton"
    :disabled="!canSave"
    @click="choose(saveToCloud)"
  >
    <FeatureTooltip feature="project.saveToCloud" icon="ph-cloud-arrow-up" location="right" />
  </v-list-item>
  <v-list-item
    v-if="cloudProjectStore.current?.level === 'owner'"
    prepend-icon="ph-share-network"
    title="Share"
    class="rounded-md"
    data-testid="shareCloudProjectButton"
    :disabled="cloudProjectStore.saving"
    @click="choose(shareOpenProject)"
  >
    <FeatureTooltip feature="project.share" icon="ph-share-network" location="right" />
  </v-list-item>
</template>
