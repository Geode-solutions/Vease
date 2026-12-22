import type { Description, Title } from "@ogw_front/types/ui";
import type { Feature } from "@ogw_front/types/features";
import { VIEW_TOOLBAR_FEATURES } from "@ogw_front/utils/view_toolbar_features";
import { useFeatureTexts } from "@ogw_front/composables/feature_texts";
import { useFeaturesStore } from "@ogw_front/stores/features";

interface GuideEntry {
  name: Title;
  description: Description;
  // Where its button is, in English: read by the chat, not displayed
  place: Description;
}

// What the chat knows of the interface: the features the user has, under the names the user sees
function useFeatureGuide(): () => GuideEntry[] {
  const featuresStore = useFeaturesStore();
  const { featureText } = useFeatureTexts();

  function placeOf({ id, parent }: Feature): Description {
    const opener = featuresStore.getFeature(parent);
    if (opener) {
      return `in the panel opened by "${featureText(opener).name}", in the top bar`;
    }
    return VIEW_TOOLBAR_FEATURES.some((feature) => feature.id === id)
      ? "in the toolbar on the right of the 3D view"
      : "in the top bar";
  }

  return () =>
    featuresStore.features.map((feature) => {
      const { name, description } = featureText(feature);
      return { name, description, place: placeOf(feature) };
    });
}

export { useFeatureGuide };
export type { GuideEntry };
