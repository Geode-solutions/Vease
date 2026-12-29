import type { Feature, FeatureId } from "@ogw_front/types/features";
import { IMPORT_FEATURE, toolFeatureId } from "@vease/utils/app_features";
import { isInContextMenu, missingButtonMessage, pageOf } from "@vease/utils/feature_places";
import { featureGroup } from "@ogw_front/utils/feature_ids";
import { until } from "@vueuse/core";
import { useFeatureTexts } from "@ogw_front/composables/feature_texts";
import { useFeaturesStore } from "@ogw_front/stores/features";
import { useFeedbackStore } from "@ogw_front/stores/feedback";
import { useUserInterfaceStore } from "@vease/stores/user_interface";
import { useViewersStore } from "@ogw_front/stores/viewers";

// The time for the viewers to show their toolbar, coming from another page
const VIEWER_TIMEOUT_MS = 3000;
const MENU_TIMEOUT_MS = 500;
// By number of viewers, from one
const LAYOUT_FEATURES: FeatureId[] = [
  "viewers.one",
  "viewers.two",
  "viewers.three",
  "viewers.four",
];

// Shows the page of a feature: whether its button is there, or the one that opens its menu
function useReachFeature(): (id: FeatureId) => Promise<boolean> {
  const featuresStore = useFeaturesStore();
  const router = useRouter();

  return async (id) => {
    const isReachable = computed(
      () =>
        featuresStore.buttonOf(id) !== undefined ||
        featuresStore.buttonOf(featureGroup(id)) !== undefined,
    );
    if (isReachable.value) {
      return true;
    }
    const page = pageOf(id);
    if (router.currentRoute.value.path !== page) {
      await navigateTo(page);
    }
    if (!isInContextMenu(id)) {
      await until(isReachable).toBe(true, { timeout: VIEWER_TIMEOUT_MS });
    }
    return isReachable.value;
  };
}

// The button of a feature, once on the page
function useFeatureButton(): (id: FeatureId) => Promise<HTMLElement | undefined> {
  const featuresStore = useFeaturesStore();
  const viewersStore = useViewersStore();
  const reachFeature = useReachFeature();

  // The menu of the layouts only has the other ones: no need to open it
  function isCurrentLayout(id: FeatureId): boolean {
    return LAYOUT_FEATURES[viewersStore.viewers.length - 1] === id;
  }

  function openerOf(id: FeatureId): HTMLElement | undefined {
    return featuresStore.buttonOf(featureGroup(id));
  }

  async function inMenu(id: FeatureId): Promise<HTMLElement | undefined> {
    openerOf(id)?.click();
    const button = await until(() => featuresStore.buttonOf(id)).not.toBeUndefined({
      timeout: MENU_TIMEOUT_MS,
    });
    return button;
  }

  return async (id) => {
    if (!(await reachFeature(id)) || isCurrentLayout(id)) {
      return undefined;
    }
    // The first click only stops the highlight that is on: the second one opens its menu
    return featuresStore.buttonOf(id) ?? (await inMenu(id)) ?? (await inMenu(id));
  };
}

// Opens a feature as its own button does
function useOpenFeature(): (feature: Feature) => Promise<void> {
  const featureButton = useFeatureButton();
  const userInterfaceStore = useUserInterfaceStore();
  const { featureText } = useFeatureTexts();
  const { $i18n } = useNuxtApp();
  const featuresStore = useFeaturesStore();
  const feedbackStore = useFeedbackStore();

  // The panels are opened directly: their button would close the one that is already open
  function openPanel({ id }: Feature): boolean {
    if (id === IMPORT_FEATURE) {
      userInterfaceStore.setShowStepper(true);
      return true;
    }
    const tool = userInterfaceStore.activeTools.find((item) => toolFeatureId(item.id) === id);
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
    const button = await featureButton(feature.id);
    const { name } = featureText(feature);
    // The button of what is already open would close it
    if (button && feature.repeated !== true && button.getAttribute("aria-pressed") !== "true") {
      button.click();
      return;
    }
    if (button || isInContextMenu(feature.id)) {
      // The menu shows the way once open, and only the user can choose a row
      featuresStore.guideTo(feature.id);
    }
    if (!button) {
      feedbackStore.add_warning($i18n.t(missingButtonMessage(feature.id), { name }));
    }
  }

  return openFeature;
}

export { useOpenFeature, useReachFeature };
