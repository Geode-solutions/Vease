import type { Feature, FeatureId } from "@ogw_front/types/features";
import { isInContextMenu, isInSceneMenu, isLayoutOf, placeOf } from "@vease/utils/feature_places";
import { toolFeatureId } from "@vease/utils/app_features";
import { until } from "@vueuse/core";
import { useFeaturePlaceTexts } from "@vease/composables/feature_place_texts";
import { useFeatureTexts } from "@ogw_front/composables/feature_texts";
import { useFeaturesStore } from "@ogw_front/stores/features";
import { useFeedbackStore } from "@ogw_front/stores/feedback";
import { useMenuStore } from "@ogw_front/stores/menu";
import { useUserInterfaceStore } from "@vease/stores/user_interface";
import { useViewersStore } from "@ogw_front/stores/viewers";

// The time for the viewers to show their toolbar, coming from another page
const VIEWER_TIMEOUT_MS = 3000;
const MENU_TIMEOUT_MS = 500;

// Shows the page of a feature, and the panel it is in
function useShowPlace(): (id: FeatureId) => Promise<void> {
  const userInterfaceStore = useUserInterfaceStore();
  const router = useRouter();

  return async (id) => {
    const currentPage = router.currentRoute.value.path;
    const { page, panel } = placeOf(id, currentPage);
    if (currentPage !== page) {
      await navigateTo(page);
    }
    if (panel) {
      userInterfaceStore[panel] = true;
    }
  };
}

// Shows where a feature is: whether its button is there, or the one that opens its menu
function useReachFeature(): (id: FeatureId) => Promise<boolean> {
  const featuresStore = useFeaturesStore();
  const showPlace = useShowPlace();

  return async (id) => {
    const isReachable = computed(
      () => (featuresStore.buttonOf(id) ?? featuresStore.openerOf(id)) !== undefined,
    );
    if (isReachable.value) {
      return true;
    }
    await showPlace(id);
    if (!isInContextMenu(id)) {
      await until(isReachable).toBe(true, { timeout: VIEWER_TIMEOUT_MS });
    }
    return isReachable.value;
  };
}

interface FeatureButton {
  // In the menu it is in
  buttonInMenu: (id: FeatureId) => Promise<HTMLElement | undefined>;
  // In its panel, that the button of the panel would close when it is already open
  panelButton: (id: FeatureId) => Promise<HTMLElement | undefined>;
}

function useFeatureButton(): FeatureButton {
  const featuresStore = useFeaturesStore();
  const showPlace = useShowPlace();

  async function shownButton(id: FeatureId): Promise<HTMLElement | undefined> {
    const button = await until(() => featuresStore.buttonOf(id)).not.toBeUndefined({
      timeout: MENU_TIMEOUT_MS,
    });
    return button;
  }

  async function inMenu(id: FeatureId): Promise<HTMLElement | undefined> {
    featuresStore.openerOf(id)?.click();
    const button = await shownButton(id);
    return button;
  }

  async function buttonInMenu(id: FeatureId): Promise<HTMLElement | undefined> {
    // The first click only stops the highlight that is on: the second one opens its menu
    return featuresStore.buttonOf(id) ?? (await inMenu(id)) ?? (await inMenu(id));
  }

  async function panelButton(id: FeatureId): Promise<HTMLElement | undefined> {
    await showPlace(id);
    const button = await shownButton(id);
    return button;
  }

  return { buttonInMenu, panelButton };
}

// Opens the menu of the scene on a setting: whether it is there. Only the user can choose between several viewers
function useOpenSceneSetting(): (id: FeatureId) => Promise<boolean> {
  const featuresStore = useFeaturesStore();
  const viewersStore = useViewersStore();
  const menuStore = useMenuStore();
  const showPlace = useShowPlace();

  return async (id) => {
    const [viewerId, ...others] = viewersStore.viewerIdList;
    if (!isInSceneMenu(id) || viewerId === undefined || others.length > 0) {
      return false;
    }
    await showPlace(id);
    menuStore.scene_menu_request = { viewer_id: viewerId, feature: id };
    const button = await until(() => featuresStore.buttonOf(id)).not.toBeUndefined({
      timeout: VIEWER_TIMEOUT_MS,
    });
    menuStore.scene_menu_request = undefined;
    return button !== undefined;
  };
}

// Says what to do first for a feature without its button on the page
function useExplainMissing(): (feature: Feature) => void {
  const { featureText } = useFeatureTexts();
  const { missingButtonText } = useFeaturePlaceTexts();
  const featuresStore = useFeaturesStore();
  const feedbackStore = useFeedbackStore();

  return (feature) => {
    if (isInContextMenu(feature.id)) {
      // The menu shows the way once open
      featuresStore.guideTo(feature.id);
    }
    feedbackStore.add_warning(missingButtonText(feature.id, featureText(feature).name));
  };
}

// Opens a feature as its own button does
function useOpenFeature(): (feature: Feature) => Promise<void> {
  const { buttonInMenu, panelButton } = useFeatureButton();
  const reachFeature = useReachFeature();
  const openSceneSetting = useOpenSceneSetting();
  const explainMissing = useExplainMissing();
  const userInterfaceStore = useUserInterfaceStore();
  const featuresStore = useFeaturesStore();
  const viewersStore = useViewersStore();
  const router = useRouter();

  function use(feature: Feature, button: HTMLElement): void {
    // The button of what is already open would close it, and only the user can choose a row
    if (feature.repeated === true || button.getAttribute("aria-pressed") === "true") {
      featuresStore.guideTo(feature.id);
    } else {
      button.click();
    }
  }

  async function openInPanel(feature: Feature): Promise<void> {
    const button = await panelButton(feature.id);
    // Without a button, the panel is the feature itself, such as the import
    if (button) {
      use(feature, button);
    }
  }

  async function openOnPage(feature: Feature): Promise<void> {
    const { id } = feature;
    userInterfaceStore.closeAllDrawers();
    if (await openSceneSetting(id)) {
      featuresStore.guideTo(id);
      return;
    }
    const isReached = await reachFeature(id);
    if (!isReached || isLayoutOf(id, viewersStore.viewers.length)) {
      explainMissing(feature);
      return;
    }
    if (featuresStore.hasSeveralButtons(id)) {
      featuresStore.guideTo(id);
      return;
    }
    const button = await buttonInMenu(id);
    if (button) {
      use(feature, button);
    } else {
      explainMissing(feature);
    }
  }

  return async (feature) => {
    const { id } = feature;
    const tool = userInterfaceStore.activeTools.find((item) => toolFeatureId(item.id) === id);
    if (tool) {
      userInterfaceStore.openTool(tool.id);
    } else if (placeOf(id, router.currentRoute.value.path).panel) {
      await openInPanel(feature);
    } else {
      await openOnPage(feature);
    }
  };
}

export { useOpenFeature, useReachFeature };
