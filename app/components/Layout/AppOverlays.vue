<script setup lang="ts">
import FeedBackSnackers from "@ogw_front/components/FeedBack/Snackers.vue";
import { OPEN_OBJECT_EVENT } from "@ogw_front/utils/openable_objects";
import { useEventListener } from "@vueuse/core";
import { useFeedbackStore } from "@ogw_front/stores/feedback";
import { useUserInterfaceStore } from "@vease/stores/user_interface";

import GlobalComponents from "@vease/components/Extensions/GlobalComponents.vue";
import HorizonStackDialog from "@vease/components/HorizonStackDialog.vue";
import UpdateSnackbar from "@vease/components/Updater/UpdateSnackbar.vue";
import { isUpdaterAvailable } from "@vease/stores/updater";

const updaterAvailable = isUpdaterAvailable();
const userInterfaceStore = useUserInterfaceStore();

// The object tree opens a data in the tool that opens its type, from an enabled extension
function onOpenObject(event: Event): void {
  if (!(event instanceof CustomEvent)) {
    return;
  }
  const item: { id?: unknown; geode_object_type?: unknown } = event.detail ?? {};
  if (!userInterfaceStore.openObject(item)) {
    useFeedbackStore().add_warning(
      `No enabled tool opens ${String(item.geode_object_type)}: enable the extension that does`,
    );
  }
}

useEventListener(globalThis, OPEN_OBJECT_EVENT, onOpenObject);
</script>
<template>
  <FeedBackSnackers />
  <UpdateSnackbar v-if="updaterAvailable" />

  <GlobalComponents />
  <HorizonStackDialog />
</template>
