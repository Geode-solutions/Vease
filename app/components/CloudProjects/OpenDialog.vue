<script setup lang="ts">
import { type CloudProject, useCloudProjects } from "@vease/composables/cloud_projects";
import ConfirmDialog from "@vease/components/CloudProjects/ConfirmDialog.vue";
import DialogFrame from "@vease/components/CloudProjects/DialogFrame.vue";
import ProjectRow from "@vease/components/CloudProjects/ProjectRow.vue";
import { errorMessage } from "@ogw_shared/utils/error_message";
import { getInfraStore } from "@vease/utils/external_stores";
import { useCloudDialogData } from "@vease/composables/cloud_dialog";
import { useCloudProjectStore } from "@vease/stores/cloud_project";
import { useDeleteCloudProject } from "@vease/composables/delete_cloud_project";
import { useFeedbackStore } from "@ogw_front/stores/feedback";
import { useOpenProject } from "@vease/composables/open_project";

const TABS = [
  {
    via: "owner",
    label: "My projects",
    empty: "You have no cloud projects yet",
    testId: "cloudOpenTabOwner",
  },
  {
    via: "person",
    label: "Shared with me",
    empty: "No project is shared with you",
    testId: "cloudOpenTabPerson",
  },
  {
    via: "company",
    label: "My company",
    empty: "No project is shared with your company",
    testId: "cloudOpenTabCompany",
  },
] as const satisfies { via: CloudProject["via"]; [text: string]: string }[];

const infraStore = getInfraStore();
const cloudProjectStore = useCloudProjectStore();
const feedbackStore = useFeedbackStore();
const { list, download } = useCloudProjects();
const { openProject } = useOpenProject();
const cloudDialog = useCloudDialogData("open", list);
const { close, data: projects, failure, loading } = cloudDialog;
const { projectToDelete, isDeleting, isLocked, deleteProject } = useDeleteCloudProject(cloudDialog);

const via = ref<CloudProject["via"]>("owner");
const importingId = ref<string>();

const isImporting = computed(() => importingId.value !== undefined);
const isBusy = computed(() => isImporting.value || isDeleting.value);
const shownProjects = computed(() =>
  projects.value?.filter((project) => project.via === via.value),
);
const emptyMessage = computed(() => TABS.find((tab) => tab.via === via.value)?.empty);

const OPEN_FAILED = "The project could not be opened";

/* A failed request to the microservices is already shown when the load rejects. After an account
   change, the dialog is no longer the one of this import: only the feedback can show its failure */
async function openDownloaded(
  file: File,
  project: CloudProject,
  isSameAccount: () => boolean,
): Promise<void> {
  let isErrorShown = false;
  const stopListening = feedbackStore.$onAction(({ name }) => {
    isErrorShown ||= name === "add_error";
  });
  try {
    const isOpened = await openProject(file, project);
    if (isOpened && isSameAccount()) {
      close();
    }
  } catch {
    if (isErrorShown) {
      return;
    }
    if (isSameAccount()) {
      failure.value = OPEN_FAILED;
    } else {
      feedbackStore.add_error(0, "", "Open from cloud", OPEN_FAILED);
    }
  } finally {
    stopListening();
  }
}

async function downloadAndOpen(id: string): Promise<void> {
  // Taken before the download: the project belongs to the account that asked for it
  const isSameAccount = cloudProjectStore.accountCheck();
  try {
    const { file, project } = await download(id);
    if (isSameAccount()) {
      await openDownloaded(file, project, isSameAccount);
    }
  } catch (error) {
    if (isSameAccount()) {
      failure.value = error;
    }
  }
}

async function importProject(id: string): Promise<void> {
  if (isImporting.value) {
    return;
  }
  importingId.value = id;
  failure.value = undefined;
  try {
    await downloadAndOpen(id);
  } finally {
    importingId.value = undefined;
  }
}

function shareProject(project: CloudProject): void {
  cloudProjectStore.shared = project;
  cloudProjectStore.dialog = "share";
}
</script>

<template>
  <DialogFrame
    dialog="open"
    title="Open from cloud"
    icon="ph-cloud-arrow-down"
    :busy="isBusy"
    :width="680"
  >
    <v-tabs v-model="via" color="primary" aria-label="Cloud projects">
      <v-tab
        v-for="tab in TABS"
        :key="tab.via"
        :value="tab.via"
        class="text-none"
        :data-testid="tab.testId"
      >
        {{ tab.label }}
      </v-tab>
    </v-tabs>

    <v-alert
      v-if="failure"
      type="error"
      variant="tonal"
      density="compact"
      class="mt-4"
      data-testid="cloudOpenError"
    >
      {{ errorMessage(failure) }}
    </v-alert>

    <div v-if="loading" class="d-flex justify-center pa-6">
      <v-progress-circular indeterminate color="primary" aria-label="Loading the projects" />
    </div>
    <template v-else-if="shownProjects">
      <p
        v-if="shownProjects.length === 0"
        class="text-medium-emphasis text-center pa-6 mb-0"
        data-testid="cloudOpenEmpty"
      >
        {{ emptyMessage }}
      </p>
      <v-list v-else bg-color="transparent" class="project-list mt-2" aria-label="Projects">
        <ProjectRow
          v-for="project in shownProjects"
          :key="project.id"
          :project="project"
          :loading="project.id === importingId"
          :disabled="isBusy || !infraStore.microservices_connected"
          :locked="isImporting || isLocked"
          @import="importProject(project.id)"
          @share="shareProject(project)"
          @delete="projectToDelete = project"
        />
      </v-list>
    </template>

    <ConfirmDialog
      v-if="projectToDelete"
      :title="`Delete “${projectToDelete.name}”?`"
      icon="ph-trash"
      confirm-label="Delete"
      color="error"
      :loading="isDeleting"
      @cancel="projectToDelete = undefined"
      @confirm="deleteProject()"
    >
      Everyone loses access and the project cannot be recovered. Copies already imported stay.
    </ConfirmDialog>
  </DialogFrame>
</template>

<style scoped>
.project-list {
  max-height: 50vh;
  overflow-y: auto;
}
</style>
