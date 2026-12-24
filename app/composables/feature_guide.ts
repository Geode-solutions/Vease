import type { Description, Title } from "@ogw_front/types/ui";
import type { FeatureGroup, FeatureId } from "@ogw_front/types/features";
import { featureGroup } from "@ogw_front/utils/feature_ids";
import { useFeatureTexts } from "@ogw_front/composables/feature_texts";
import { useFeaturesStore } from "@ogw_front/stores/features";

interface GuideEntry {
  id: FeatureId;
  name: Title;
  description: Description;
  // Where its button is, in English: read by the chat, not displayed
  place: Description;
  hasVideo: boolean;
}

const TOP_BAR = "in the top bar";
const VIEWER_TOOLBAR = "in the toolbar on the right of the 3D view";
const CONTEXT_MENU =
  "in the menu opened by a right click on an object, in the 3D view or in the object tree, behind its button for the points, the edges or the style";
const OBJECTS_TREE =
  "in the objects tree on the left of the 3D view: its toolbar, or the row of an object";
const SCENE_MENU = "in the menu opened by a right click on the background of the 3D view";
const VIEW_CORNER = "in the bottom right corner of the 3D view";
const SIDE_BAR = "in the bar on the left of the window";
const DATA_MANAGER =
  "in the page of the data manager, opened from the bar on the left of the window";

// What the chat knows of the interface: the features the user has, under the names the user sees
function useFeatureGuide(): () => GuideEntry[] {
  const featuresStore = useFeaturesStore();
  const { featureText } = useFeatureTexts();
  const { t: translate } = useNuxtApp().$i18n;

  function places(): Record<FeatureGroup, Description> {
    return {
      viewerTools: VIEWER_TOOLBAR,
      highlight: `behind the button "${translate("viewToolbar.highlight")}", ${VIEWER_TOOLBAR}`,
      dataStyle: CONTEXT_MENU,
      viewers: `behind the button "${translate("viewToolbar.viewersLayout")}", ${TOP_BAR}, or between two viewers`,
      objectTree: OBJECTS_TREE,
      scene: SCENE_MENU,
      view: VIEW_CORNER,
      sideBar: SIDE_BAR,
      dataManager: DATA_MANAGER,
      project: `in the menu "Project", ${TOP_BAR}`,
      import: `in the panel opened by "${translate("topBar.import")}", ${TOP_BAR}`,
      create: `in the panel opened by "${translate("topBar.create")}", ${TOP_BAR}`,
    };
  }

  return () => {
    const placeOf = places();
    return featuresStore.features.map((feature) => {
      const { name, description } = featureText(feature);
      return {
        id: feature.id,
        name,
        description,
        place: placeOf[featureGroup(feature.id)] ?? TOP_BAR,
        hasVideo: feature.videos !== undefined,
      };
    });
  };
}

export { useFeatureGuide };
export type { GuideEntry };
