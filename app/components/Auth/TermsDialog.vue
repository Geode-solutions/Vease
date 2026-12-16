<script setup lang="ts">
import GlassCard from "@ogw_front/components/GlassCard.vue";
import MarkdownText from "@vease/components/MarkdownText.vue";

const show = defineModel({ type: Boolean, default: false });

interface Props {
  version: string;
  text: string;
}
const { version, text } = defineProps<Props>();
</script>

<template>
  <v-dialog v-model="show" max-width="820">
    <GlassCard variant="panel" padding="pa-8" rounded="xl" border="border-primary">
      <v-card-title class="text-h4 font-weight-bold px-0"> Terms of Use </v-card-title>
      <v-card-subtitle class="px-0 mb-6"> Version {{ version }} </v-card-subtitle>
      <!-- Focusable: the text scrolls with the keyboard too -->
      <v-sheet
        rounded="lg"
        border
        color="surface-bright"
        class="terms-text pa-6 mb-6"
        tabindex="0"
        role="region"
        aria-label="Terms of Use"
        data-testid="termsText"
      >
        <MarkdownText :source="text" />
      </v-sheet>
      <v-card-actions class="px-0 justify-end">
        <v-btn
          text="Close"
          variant="text"
          rounded="pill"
          class="text-none px-6"
          data-testid="termsCloseButton"
          @click="show = false"
        />
      </v-card-actions>
    </GlassCard>
  </v-dialog>
</template>

<style scoped>
.terms-text {
  max-height: 60vh;
  overflow-y: auto;
}
</style>
