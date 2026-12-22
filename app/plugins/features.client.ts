import { APP_FEATURES, toolFeature } from "@vease/utils/app_features";
import { useFeaturesStore } from "@ogw_front/stores/features";
import { useUserInterfaceStore } from "@vease/stores/user_interface";

export default defineNuxtPlugin(() => {
  const featuresStore = useFeaturesStore();
  const userInterfaceStore = useUserInterfaceStore();
  featuresStore.setAppVersion(useRuntimeConfig().public.VERSION);
  featuresStore.register(APP_FEATURES);
  featuresStore.register(() => userInterfaceStore.activeTools.map((tool) => toolFeature(tool)));
});
