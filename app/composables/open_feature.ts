import type { Feature } from "@ogw_front/types/features";
import { toolFeature } from "@vease/utils/app_features";
import { until } from "@vueuse/core";
import { useFeatureTexts } from "@ogw_front/composables/feature_texts";
import { useFeaturesStore } from "@ogw_front/stores/features";
import { useFeedbackStore } from "@ogw_front/stores/feedback";
import { useUserInterfaceStore } from "@vease/stores/user_interface";

// The time for the viewers to show their toolbar, coming from another page
const VIEWER_TIMEOUT_MS = 3000;

// Opens a feature as its own button does
function useOpenFeature(): (feature: Feature) => Promise<void> {
  const featuresStore = useFeaturesStore();
  const userInterfaceStore = useUserInterfaceStore();
  const { featureText } = useFeatureTexts();
  const { $i18n } = useNuxtApp();

  // The panels are opened directly: their button would close the one that is already open
  function openPanel({ id }: Feature): boolean {
    if (id === "import") {
      userInterfaceStore.setShowStepper(true);
      return true;
    }
    if (id === "create") {
      userInterfaceStore.setShowCreateTools(true);
      return true;
    }
    const tool = userInterfaceStore.activeTools.find((item) => toolFeature(item).id === id);
    if (tool) {
      userInterfaceStore.openTool(tool.id);
    }
    return tool !== undefined;
  }

  async function openFeature(feature: Feature): Promise<void> {
    if (openPanel(feature)) {
      return;
    }
    userInterfaceStore.closeAllDrawers();
    if (featuresStore.buttonOf(feature.id) === undefined) {
      await navigateTo("/");
      await until(() => featuresStore.buttonOf(feature.id)).not.toBeUndefined({
        timeout: VIEWER_TIMEOUT_MS,
      });
    }
    const button = featuresStore.buttonOf(feature.id);
    if (button) {
      button.click();
      return;
    }
    useFeedbackStore().add_warning(
      $i18n.t("featureSearch.noViewer", { name: featureText(feature).name }),
    );
  }

  return openFeature;
}

export { useOpenFeature };
