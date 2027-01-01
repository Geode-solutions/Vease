<script setup lang="ts">
import type { Label } from "@ogw_front/types/ui";
import type { Member } from "@vease/composables/cloud_projects";

const LEVELS = [
  { title: "Reader", value: "reader" },
  { title: "Editor", value: "editor" },
] as const satisfies { title: Label; value: Member["level"] }[];

interface Props {
  // Whose level it is: read by screen readers, not shown
  label: Label;
  disabled: boolean;
  loading?: boolean;
}
const { label, disabled, loading = false } = defineProps<Props>();

const level = defineModel<Member["level"]>({ required: true });
</script>

<template>
  <v-select
    v-model="level"
    :items="LEVELS"
    :label="label"
    single-line
    variant="outlined"
    density="compact"
    color="primary"
    hide-details
    class="level-select"
    :disabled="disabled"
    :loading="loading"
  />
</template>

<style scoped>
.level-select {
  flex: 0 0 130px;
}
</style>
