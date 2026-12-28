<script setup lang="ts">
import type { CssColor, IconName, Label } from "@ogw_front/types/ui";
import { focusedControl, restoreFocus } from "@vease/utils/restore_focus";
import GlassCard from "@ogw_front/components/GlassCard.vue";

// Asks above another dialog: to mount while there is something to confirm
interface Props {
  title: Label;
  icon: IconName;
  confirmLabel: Label;
  color: CssColor;
  // The confirmed action runs: the dialog stays open
  loading: boolean;
}
const { title, icon, confirmLabel, color, loading } = defineProps<Props>();

interface Emits {
  cancel: [];
  confirm: [];
}
const emit = defineEmits<Emits>();

const titleId = useId();
const messageId = useId();

const opener = focusedControl();
onUnmounted(() => {
  // It can be gone with what the confirmed action removed
  if (opener?.isConnected === true) {
    restoreFocus(opener);
  }
});
</script>

<template>
  <v-dialog
    :model-value="true"
    max-width="460"
    :persistent="loading"
    :aria-labelledby="titleId"
    :aria-describedby="messageId"
    @update:model-value="emit('cancel')"
  >
    <GlassCard variant="panel" padding="pa-8">
      <v-card-title class="px-0 pt-0 pb-4 text-h5 font-weight-bold d-flex align-center">
        <v-icon :icon="icon" class="mr-3 text-h4" :color="color" />
        <span :id="titleId" class="text-wrap text-break" data-testid="cloudConfirmTitle">{{
          title
        }}</span>
      </v-card-title>
      <p :id="messageId" class="mb-0 text-break" data-testid="cloudConfirmMessage"><slot /></p>
      <v-card-actions class="px-0 pb-0 mt-6">
        <v-btn
          variant="text"
          color="primary"
          size="large"
          class="text-none rounded-pill"
          data-testid="cloudConfirmCancel"
          :disabled="loading"
          @click="emit('cancel')"
        >
          Cancel
        </v-btn>
        <v-spacer />
        <v-btn
          :color="color"
          size="large"
          variant="flat"
          class="submit text-none rounded-pill font-weight-bold"
          data-testid="cloudConfirmSubmit"
          :loading="loading"
          :disabled="loading"
          @click="emit('confirm')"
        >
          {{ confirmLabel }}
        </v-btn>
      </v-card-actions>
    </GlassCard>
  </v-dialog>
</template>

<style scoped>
/* The error color of the dark theme is light, and Vuetify writes in white on it */
.submit {
  --v-theme-on-error: var(--v-theme-surface);
}
</style>
