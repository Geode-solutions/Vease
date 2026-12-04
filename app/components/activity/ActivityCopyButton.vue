<script setup lang="ts">
import { useCopyToClipboard } from "@ogw_front/composables/copy_to_clipboard";

// Only an unfolded row has them: the clipboard permissions are not asked for every row
const { text } = defineProps<{ text: string }>();
const { copy, copied } = useCopyToClipboard();
</script>

<template>
  <v-btn
    icon
    size="x-small"
    variant="text"
    density="comfortable"
    class="activity-copy ml-1"
    @click="copy(text)"
  >
    <v-icon size="14">{{ copied ? "ph-check" : "ph-copy" }}</v-icon>
    <v-tooltip activator="parent" location="top">{{ copied ? "Copied" : "Copy" }}</v-tooltip>
  </v-btn>
</template>
