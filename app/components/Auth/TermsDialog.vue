<script setup lang="ts">
import GlassCard from "@ogw_front/components/GlassCard.vue";
import MarkdownText from "@vease/components/MarkdownText.vue";
import PrintOnly from "@vease/components/PrintOnly.vue";

const show = defineModel({ type: Boolean, default: false });

interface Props {
  version: string;
  text: string;
  date?: string;
  // The last version the user accepted, and when
  acceptedVersion?: string;
  acceptedAt?: string;
}
const {
  version,
  text,
  date = undefined,
  acceptedVersion = undefined,
  acceptedAt = undefined,
} = defineProps<Props>();

const versionLabel = computed(() =>
  date === undefined ? `Version ${version}` : `Version ${version}, published on ${date}`,
);
const acceptanceLabel = computed(() => {
  if (acceptedVersion === undefined) {
    return undefined;
  }
  if (acceptedAt === undefined) {
    return `You accepted version ${acceptedVersion}`;
  }
  return `You accepted version ${acceptedVersion} on ${new Date(acceptedAt).toLocaleString()}`;
});

// The print dialog of the system also saves as PDF
function printTerms(): void {
  globalThis.print();
}
</script>

<template>
  <v-dialog v-model="show" max-width="820">
    <GlassCard variant="panel" padding="pa-8" rounded="xl" border="border-primary">
      <v-card-title class="text-h4 font-weight-bold px-0"> Terms of Use </v-card-title>
      <v-card-subtitle class="px-0 mb-6">
        <div data-testid="termsVersion">{{ versionLabel }}</div>
        <div v-if="acceptanceLabel" data-testid="termsAcceptance">{{ acceptanceLabel }}</div>
      </v-card-subtitle>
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
          text="Print or save as PDF"
          variant="text"
          rounded="pill"
          class="text-none px-6"
          prepend-icon="ph-printer"
          data-testid="termsPrintButton"
          @click="printTerms()"
        />
        <v-btn
          text="Close"
          variant="text"
          rounded="pill"
          class="text-none px-6"
          data-testid="termsCloseButton"
          @click="show = false"
        />
      </v-card-actions>
      <PrintOnly>
        <h1>Terms of Use</h1>
        <p>{{ versionLabel }}</p>
        <MarkdownText :source="text" />
      </PrintOnly>
    </GlassCard>
  </v-dialog>
</template>

<style scoped>
.terms-text {
  max-height: 60vh;
  overflow-y: auto;
}
</style>
