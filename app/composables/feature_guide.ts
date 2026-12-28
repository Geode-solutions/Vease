import type { Description, Title } from "@ogw_front/types/ui";
import type { FeatureId } from "@ogw_front/types/features";
import { placeOf } from "@vease/utils/feature_places";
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

// What the chat knows of the interface: the features the user has, under the names the user sees
function useFeatureGuide(): () => GuideEntry[] {
  const featuresStore = useFeaturesStore();
  const { featureText } = useFeatureTexts();
  const { t: translate } = useNuxtApp().$i18n;

  function placeText(id: FeatureId): Description {
    const { place = "", opener } = placeOf(id) ?? {};
    return opener === undefined ? place : `behind the button "${translate(opener)}", ${place}`;
  }

  return () =>
    featuresStore.features.map((feature) => {
      const { name, description } = featureText(feature);
      return {
        id: feature.id,
        name,
        description,
        place: placeText(feature.id),
        hasVideo: feature.videos !== undefined,
      };
    });
}

export { useFeatureGuide };
export type { GuideEntry };
