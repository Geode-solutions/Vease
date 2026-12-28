<script setup lang="ts">
import type { CloudProject } from "@vease/composables/cloud_projects";
import { fileSize } from "@vease/utils/megabytes";
import { formatTimeAgo } from "@vueuse/core";

interface Props {
  project: CloudProject;
  loading: boolean;
  disabled: boolean;
}
const { project, loading, disabled } = defineProps<Props>();

interface Emits {
  import: [];
}
const emit = defineEmits<Emits>();

const details = computed(() =>
  [project.ownerEmail, formatTimeAgo(new Date(project.updatedAt)), fileSize(project.size)].join(
    " · ",
  ),
);
</script>

<template>
  <v-list-item :title="project.name" :subtitle="details" data-testid="cloudProjectRow">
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
    </template>
  </v-list-item>
</template>
