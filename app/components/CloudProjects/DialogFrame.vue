<script setup lang="ts">
import type { IconName, Label } from "@ogw_front/types/ui";
import type { CloudDialog } from "@vease/stores/cloud_project";
import GlassCard from "@ogw_front/components/GlassCard.vue";
import { useCloudDialog } from "@vease/composables/cloud_dialog";

const DEFAULT_WIDTH = 520;

interface Props {
  dialog: CloudDialog;
  title: Label;
  icon: IconName;
  // Its action runs: the dialog stays open
  busy?: boolean;
  width?: number;
}
const { dialog, title, icon, busy = false, width = DEFAULT_WIDTH } = defineProps<Props>();

const { isOpen, close } = useCloudDialog(dialog);
const titleId = useId();

function onUpdateShow(value: boolean): void {
  if (!value) {
    close();
  }
}
</script>

<template>
  <v-dialog
    :model-value="isOpen"
    :max-width="width"
    :persistent="busy"
    :aria-labelledby="titleId"
    @update:model-value="onUpdateShow"
  >
    <GlassCard variant="panel" padding="pa-8">
      <v-card-title class="px-0 pt-0 pb-4 text-h5 font-weight-bold d-flex align-center">
        <v-icon :icon="icon" class="mr-3 text-h4" color="primary" />
        <span :id="titleId" class="text-wrap">{{ title }}</span>
        <v-spacer />
        <v-btn
          icon="ph-x"
          variant="text"
          size="small"
          aria-label="Close"
          data-testid="cloudDialogClose"
          :disabled="busy"
          @click="close()"
        />
      </v-card-title>
      <slot />
    </GlassCard>
  </v-dialog>
</template>
