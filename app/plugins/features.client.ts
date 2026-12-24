import { APP_FEATURES, IMPORT_FEATURE, toolFeature } from "@vease/utils/app_features";
import { useFeaturesStore } from "@ogw_front/stores/features";
import { useUserInterfaceStore } from "@vease/stores/user_interface";

export default defineNuxtPlugin(() => {
  const featuresStore = useFeaturesStore();
  const userInterfaceStore = useUserInterfaceStore();
  featuresStore.register(APP_FEATURES);
  featuresStore.register(() => userInterfaceStore.activeTools.map((tool) => toolFeature(tool)));
  // Its button only opens the panel: nothing else says that the user has seen it
  watch(
    () => userInterfaceStore.showStepper,
    (isShown) => {
      if (isShown) {
        featuresStore.markViewed(IMPORT_FEATURE);
      }
    },
  );
});
