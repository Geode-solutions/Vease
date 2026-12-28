<script setup lang="ts">
import { ACCESS_LOST, isAccessLost, useSaveCloudProject } from "@vease/composables/save_cloud_project";
import {
  DATA_CHANGED,
  type DataCheck,
  ProjectConflictError,
  useCloudProjects,
} from "@vease/composables/cloud_projects";
import DialogFrame from "@vease/components/CloudProjects/DialogFrame.vue";
import { errorMessage } from "@ogw_shared/utils/error_message";
import { formatTimeAgo } from "@vueuse/core";
import { useCloudDialogData } from "@vease/composables/cloud_dialog";
import { useCloudProjectStore } from "@vease/stores/cloud_project";

const cloudProjectStore = useCloudProjectStore();
const { info } = useCloudProjects();
const { replaceVersion } = useSaveCloudProject();

// Taken again with each version to show: a project opened behind the dialog must not replace it
let isDataUnchanged: DataCheck = cloudProjectStore.dataCheck();

const {
  close,
  data: newerVersion,
  failure,
  loading,
  reload,
} = useCloudDialogData("conflict", async () => {
  isDataUnchanged = cloudProjectStore.dataCheck();
  const { current } = cloudProjectStore;
  if (current === undefined) {
    throw new Error(DATA_CHANGED);
  }
  const project = await info(current.id);
  return project;
});

const isRefused = computed(
  () => isAccessLost(failure.value) || newerVersion.value?.level === "reader",
);
const isStillOpen = computed(
  () => newerVersion.value === undefined || newerVersion.value.id === cloudProjectStore.current?.id,
);
const canReplace = computed(
  () => newerVersion.value !== undefined && isStillOpen.value && !cloudProjectStore.saving,
);
const error = computed(() => {
  if (!isStillOpen.value) {
    return DATA_CHANGED;
  }
  if (failure.value !== undefined) {
    return errorMessage(failure.value);
  }
  return undefined;
});

async function replace(): Promise<void> {
  if (!newerVersion.value) {
    return;
  }
  failure.value = undefined;
  try {
    if (await replaceVersion(newerVersion.value, isDataUnchanged)) {
      close();
    }
  } catch (replaceError) {
    if (replaceError instanceof ProjectConflictError) {
      await reload();
    } else {
      failure.value = replaceError;
    }
  }
}

function saveAsNew(): void {
  cloudProjectStore.dialog = "save";
}
</script>

<template>
  <DialogFrame
    dialog="conflict"
    title="This project was changed since you opened it"
    icon="ph-warning"
    :busy="cloudProjectStore.saving"
    :width="640"
  >
    <div v-if="loading" class="d-flex justify-center pa-4">
      <v-progress-circular indeterminate color="primary" aria-label="Loading the newer version" />
    </div>
    <p v-else-if="isRefused" class="mb-0" data-testid="cloudConflictMessage">{{ ACCESS_LOST }}</p>
    <template v-else>
      <p v-if="newerVersion" class="mb-0" data-testid="cloudConflictMessage">
        {{ newerVersion.updatedByEmail }} saved a newer version
        {{ formatTimeAgo(new Date(newerVersion.updatedAt)) }}. If you replace it, that version cannot
        be recovered.
      </p>
      <v-alert
        v-if="error"
        type="error"
        variant="tonal"
        density="compact"
        class="mt-4"
        data-testid="cloudConflictError"
      >
        {{ error }}
      </v-alert>
    </template>

    <v-card-actions class="px-0 pb-0 mt-6">
      <v-btn
        variant="text"
        color="primary"
        size="large"
        class="text-none rounded-pill"
        data-testid="cloudConflictCancel"
        :disabled="cloudProjectStore.saving"
        @click="close()"
      >
        Cancel
      </v-btn>
      <v-spacer />
      <v-btn
        variant="tonal"
        color="primary"
        size="large"
        class="text-none rounded-pill"
        data-testid="cloudConflictSaveAsNew"
        :disabled="cloudProjectStore.saving"
        @click="saveAsNew()"
      >
        Save as a new project
      </v-btn>
      <v-btn
        v-if="!isRefused"
        color="accent"
        size="large"
        variant="flat"
        class="text-none rounded-pill font-weight-bold"
        data-testid="cloudConflictReplace"
        :loading="cloudProjectStore.saving"
        :disabled="!canReplace"
        @click="replace()"
      >
        Replace it
      </v-btn>
    </v-card-actions>
  </DialogFrame>
</template>
