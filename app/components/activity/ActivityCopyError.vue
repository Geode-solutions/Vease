<script setup lang="ts">
import type { Message } from "@ogw_front/types/ui";
import { useCopyToClipboard } from "@ogw_front/composables/copy_to_clipboard";

// Only an unfolded error has it: the clipboard permissions are not asked for every row
const { error } = defineProps<{ error: Message }>();
const { copy, copied } = useCopyToClipboard();
</script>

<template>
  <v-btn
    icon
    size="x-small"
    variant="text"
    density="comfortable"
    class="ml-1"
    data-testid="activityCopyError"
    @click="copy(error)"
  >
    <v-icon size="14">{{ copied ? "ph-check" : "ph-copy" }}</v-icon>
    <v-tooltip activator="parent" location="top">{{ copied ? "Copied" : "Copy" }}</v-tooltip>
  </v-btn>
</template>
