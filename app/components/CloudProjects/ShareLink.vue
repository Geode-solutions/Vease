<script setup lang="ts">
import type { DisplayText } from "@ogw_front/types/ui";
import { useCopyToClipboard } from "@ogw_front/composables/copy_to_clipboard";

interface Props {
  link: DisplayText;
}
const { link } = defineProps<Props>();

const { copy, copied: isCopied } = useCopyToClipboard();
</script>

<template>
  <div class="d-flex flex-wrap align-center ga-2">
    <span class="link flex-1-1 text-break" data-testid="cloudShareLink">{{ link }}</span>
    <v-btn
      variant="tonal"
      color="primary"
      class="text-none rounded-pill"
      data-testid="cloudShareCopy"
      :prepend-icon="isCopied ? 'ph-check' : 'ph-copy'"
      @click="copy(link)"
    >
      <span aria-live="polite">{{ isCopied ? "Link copied" : "Copy link" }}</span>
    </v-btn>
  </div>
</template>

<style scoped>
/* The app makes its texts unselectable */
.link {
  user-select: all;
}
</style>
