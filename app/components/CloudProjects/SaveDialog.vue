<script setup lang="ts">
import DialogFrame from "@vease/components/CloudProjects/DialogFrame.vue";
import { errorMessage } from "@ogw_shared/utils/error_message";
import { useCloudDialog } from "@vease/composables/cloud_dialog";
import { useCloudProjectStore } from "@vease/stores/cloud_project";
import { useSaveCloudProject } from "@vease/composables/save_cloud_project";

const MAX_NAME_LENGTH = 100;

const cloudProjectStore = useCloudProjectStore();
const { isOpen, close } = useCloudDialog("save");
const { createProject, showSaveFailure } = useSaveCloudProject();

const name = ref("");
const notice = ref<string>();
const failure = ref<unknown>();

const trimmedName = computed(() => name.value.trim());
const isTooLong = computed(() => trimmedName.value.length > MAX_NAME_LENGTH);
const canSave = computed(
  () => trimmedName.value !== "" && !isTooLong.value && !cloudProjectStore.saving,
);

function reset(): void {
  name.value = cloudProjectStore.current?.name ?? "";
  failure.value = undefined;
  notice.value = cloudProjectStore.saveNotice;
  cloudProjectStore.saveNotice = undefined;
}

watch(
  isOpen,
  (open) => {
    if (open) {
      reset();
    }
  },
  { immediate: true },
);

async function submit(): Promise<void> {
  if (!canSave.value) {
    return;
  }
  failure.value = undefined;
  try {
    if (await createProject(trimmedName.value)) {
      close();
    }
  } catch (error) {
    if (isOpen.value) {
      failure.value = error;
    } else {
      showSaveFailure(error);
    }
  }
}
</script>

<template>
  <DialogFrame
    dialog="save"
    title="Save to cloud"
    icon="ph-cloud-arrow-up"
    :busy="cloudProjectStore.saving"
  >
    <v-form data-testid="cloudSaveForm" @submit.prevent="submit()">
      <v-alert
        v-if="notice"
        type="info"
        variant="tonal"
        density="compact"
        class="mb-4"
        data-testid="cloudSaveNotice"
      >
        {{ notice }}
      </v-alert>

      <v-text-field
        v-model="name"
        label="Project name"
        variant="outlined"
        color="primary"
        autofocus
        hide-details="auto"
        class="name"
        data-testid="cloudSaveName"
        :error-messages="isTooLong ? `Use at most ${MAX_NAME_LENGTH} characters` : undefined"
        :readonly="cloudProjectStore.saving"
      />

      <v-alert
        v-if="failure"
        type="error"
        variant="tonal"
        density="compact"
        class="mt-4"
        data-testid="cloudSaveError"
      >
        {{ errorMessage(failure) }}
      </v-alert>

      <v-card-actions class="px-0 pb-0 mt-6">
        <v-btn
          variant="text"
          color="primary"
          size="large"
          class="text-none rounded-pill"
          data-testid="cloudSaveCancel"
          :disabled="cloudProjectStore.saving"
          @click="close()"
        >
          Cancel
        </v-btn>
        <v-spacer />
        <v-btn
          type="submit"
          color="accent"
          size="large"
          variant="flat"
          class="text-none rounded-pill font-weight-bold"
          data-testid="cloudSaveSubmit"
          :loading="cloudProjectStore.saving"
          :disabled="!canSave"
        >
          Save
        </v-btn>
      </v-card-actions>
    </v-form>
  </DialogFrame>
</template>

<style scoped>
/* A global rule of OpenGeodeWeb-Front hides the messages of all the fields */
.name :deep(.v-input__details) {
  display: flex;
}
</style>
