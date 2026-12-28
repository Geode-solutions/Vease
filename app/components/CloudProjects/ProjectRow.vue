<script setup lang="ts">
import type { CloudProject } from "@vease/composables/cloud_projects";
import { fileSize } from "@vease/utils/megabytes";
import { formatTimeAgo } from "@vueuse/core";

interface Props {
  project: CloudProject;
  loading: boolean;
  // Whether it can be imported
  disabled: boolean;
  // Another action runs: the project cannot be shared or deleted
  locked: boolean;
}
const { project, loading, disabled, locked } = defineProps<Props>();

interface Emits {
  import: [];
  share: [];
  delete: [];
}
const emit = defineEmits<Emits>();

const details = computed(
  () => `\u00A0· ${formatTimeAgo(new Date(project.updatedAt))} · ${fileSize(project.size)}`,
);
</script>

<template>
  <v-list-item data-testid="cloudProjectRow">
    <template #title>
      <span data-testid="cloudProjectName">
        {{ project.name }}
        <v-tooltip activator="parent" location="top" :text="project.name" />
      </span>
    </template>
    <template #subtitle>
      <span class="subtitle d-flex">
        <span class="text-truncate" data-testid="cloudProjectOwner">
          {{ project.ownerEmail }}
          <v-tooltip activator="parent" location="top" :text="project.ownerEmail" />
        </span>
        <span class="flex-shrink-0" data-testid="cloudProjectDetails">{{ details }}</span>
      </span>
    </template>
    <template #append>
      <v-btn
        variant="tonal"
        color="primary"
        class="text-none rounded-pill ml-4"
        data-testid="cloudProjectImport"
        :aria-label="`Import ${project.name}`"
        :loading="loading"
        :disabled="disabled"
        @click="emit('import')"
      >
        Import
      </v-btn>
      <template v-if="project.level === 'owner'">
        <v-btn
          icon
          variant="text"
          size="small"
          class="ml-2"
          data-testid="cloudProjectShare"
          :aria-label="`Share ${project.name}`"
          :disabled="locked"
          @click="emit('share')"
        >
          <v-icon icon="ph-share-network" />
          <v-tooltip activator="parent" location="top" text="Share" />
        </v-btn>
        <v-btn
          icon
          variant="text"
          size="small"
          data-testid="cloudProjectDelete"
          :aria-label="`Delete ${project.name}`"
          :disabled="locked"
          @click="emit('delete')"
        >
          <v-icon icon="ph-trash" />
          <v-tooltip activator="parent" location="top" text="Delete" />
        </v-btn>
      </template>
    </template>
  </v-list-item>
</template>

<style scoped>
/* The line height of Vuetify cuts the bottom of some letters */
.subtitle {
  line-height: 1.25rem;
}
</style>
