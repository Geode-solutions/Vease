<script setup lang="ts">
import GlassCard from "@ogw_front/components/GlassCard.vue";
import type { SaveChoice } from "@vease/composables/open_project";

interface Props {
  show: boolean;
}
const { show } = defineProps<Props>();

interface Emits {
  choose: [choice: SaveChoice];
}
const emit = defineEmits<Emits>();

// Closing the dialog keeps the open project
function onUpdateShow(value: boolean): void {
  if (!value) {
    emit("choose", "cancel");
  }
}
</script>

<template>
  <v-dialog :model-value="show" max-width="460" @update:model-value="onUpdateShow">
    <GlassCard variant="panel" padding="pa-8" :width="460">
      <v-card-title class="pb-2 text-h5 font-weight-bold d-flex align-center">
        <v-icon icon="ph-floppy-disk" class="mr-3 text-h4" color="primary" />
        Save the current project?
      </v-card-title>

      <v-card-subtitle class="ma-0">The open project will be replaced.</v-card-subtitle>

      <v-card-actions class="px-0 pb-0 mt-6">
        <v-btn
          variant="text"
          color="primary"
          size="large"
          class="text-none rounded-pill"
          data-testid="saveBeforeOpenCancel"
          @click="emit('choose', 'cancel')"
        >
          Cancel
        </v-btn>

        <v-spacer />

        <v-btn
          variant="tonal"
          color="primary"
          size="large"
          class="text-none rounded-pill"
          data-testid="saveBeforeOpenDiscard"
          @click="emit('choose', 'discard')"
        >
          Don't save
        </v-btn>

        <v-btn
          color="accent"
          size="large"
          variant="flat"
          class="text-none rounded-pill font-weight-bold"
          data-testid="saveBeforeOpenSave"
          @click="emit('choose', 'save')"
        >
          <v-icon start>ph-floppy-disk</v-icon>
          Save
        </v-btn>
      </v-card-actions>
    </GlassCard>
  </v-dialog>
</template>
