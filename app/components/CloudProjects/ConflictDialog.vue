<script setup lang="ts">
import {
  ACCESS_LOST,
  isAccessLost,
  useSaveCloudProject,
} from "@vease/composables/save_cloud_project";
import {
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
const { replaceVersion, showSaveFailure } = useSaveCloudProject();

// Taken again with each version to show: data opened since must not replace it
let isDataUnchanged: DataCheck = cloudProjectStore.dataCheck();

const {
  isOpen,
  close,
  data: newerVersion,
  failure,
  loading,
  reload,
} = useCloudDialogData("conflict", async () => {
  isDataUnchanged = cloudProjectStore.dataCheck();
  const { conflict } = cloudProjectStore;
  if (conflict === undefined) {
    return undefined;
  }
  const project = await info(conflict.id);
  return project;
});

const isStillOpen = computed(
  () => cloudProjectStore.current?.id === cloudProjectStore.conflict?.id,
);
const isRefused = computed(
  () => isAccessLost(failure.value) || newerVersion.value?.level === "reader",
);
const error = computed(() => {
  if (!isStillOpen.value) {
    return `“${cloudProjectStore.conflict?.name}” is no longer the open project, so it cannot be replaced.`;
  }
  if (failure.value !== undefined) {
    return errorMessage(failure.value);
  }
  return undefined;
});

async function onReplaceFailure(replaceError: unknown): Promise<void> {
  if (!isOpen.value) {
    showSaveFailure(replaceError);
    return;
  }
  const isConflict = replaceError instanceof ProjectConflictError;
  if (isConflict || !isDataUnchanged()) {
    await reload();
  }
  // The newer version explains a conflict, and the reload may have its own failure
  if (!isConflict) {
    failure.value ??= replaceError;
  }
}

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
    await onReplaceFailure(replaceError);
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
    <p v-else-if="isRefused && isStillOpen" class="mb-0" data-testid="cloudConflictMessage">
      {{ ACCESS_LOST }}
    </p>
    <template v-else>
      <p v-if="newerVersion && isStillOpen" class="mb-0" data-testid="cloudConflictMessage">
        {{ newerVersion.updatedByEmail || "Someone" }} saved a newer version of “{{
          newerVersion.name
        }}” {{ formatTimeAgo(new Date(newerVersion.updatedAt)) }}. If you replace it, that version
        cannot be recovered.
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
        v-if="isStillOpen && !isRefused"
        color="accent"
        size="large"
        variant="flat"
        class="text-none rounded-pill font-weight-bold"
        data-testid="cloudConflictReplace"
        :loading="cloudProjectStore.saving"
        :disabled="!newerVersion || cloudProjectStore.saving"
        @click="replace()"
      >
        Replace it
      </v-btn>
    </v-card-actions>
  </DialogFrame>
</template>
