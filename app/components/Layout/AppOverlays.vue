<script setup lang="ts">
import { OPEN_OBJECT_EVENT, type OpenObjectDetail } from "@ogw_front/utils/openable_objects";
import FeatureVideoDialog from "@ogw_front/components/Feature/VideoDialog.vue";
import FeedBackSnackers from "@ogw_front/components/FeedBack/Snackers.vue";
import { useEventListener } from "@vueuse/core";
import { useFeedbackStore } from "@ogw_front/stores/feedback";
import { useUserInterfaceStore } from "@vease/stores/user_interface";

import ConflictDialog from "@vease/components/CloudProjects/ConflictDialog.vue";
import GlobalComponents from "@vease/components/Extensions/GlobalComponents.vue";
import HorizonStackDialog from "@vease/components/HorizonStackDialog.vue";
import OpenDialog from "@vease/components/CloudProjects/OpenDialog.vue";
import SaveDialog from "@vease/components/CloudProjects/SaveDialog.vue";
import ShareDialog from "@vease/components/CloudProjects/ShareDialog.vue";
import UpdateSnackbar from "@vease/components/Updater/UpdateSnackbar.vue";
import { isUpdaterAvailable } from "@vease/stores/updater";

const updaterAvailable = isUpdaterAvailable();
const userInterfaceStore = useUserInterfaceStore();
const feedbackStore = useFeedbackStore();

// The object tree opens a data in the tool that opens its type, from an enabled extension
function onOpenObject(event: Event): void {
  if (!(event instanceof CustomEvent)) {
    return;
  }
  const item: OpenObjectDetail = event.detail ?? {};
  if (!userInterfaceStore.openObject(item)) {
    feedbackStore.add_warning(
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
  <FeatureVideoDialog />
  <OpenDialog />
  <SaveDialog />
  <ConflictDialog />
  <ShareDialog />
</template>
