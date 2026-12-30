import type { Description, Title } from "@ogw_front/types/ui";
import type { Feature, FeatureId } from "@ogw_front/types/features";
import { useFeaturePlaceTexts } from "@vease/composables/feature_place_texts";
import { useFeatureTexts } from "@ogw_front/composables/feature_texts";
import { useFeaturesStore } from "@ogw_front/stores/features";

interface GuideEntry {
  id: FeatureId;
  name: Title;
  description: Description;
  // Where its button is: read by the chat, not displayed
  place: Description;
  hasVideo: boolean;
}

// What the chat knows of the interface: the features the user has, under the names the user sees
function useFeatureGuide(): () => GuideEntry[] {
  const featuresStore = useFeaturesStore();
  const { featureText } = useFeatureTexts();
  const { placeText } = useFeaturePlaceTexts();
  const { locale } = useNuxtApp().$i18n;

  // In the language of the interface: only the card needs its theme
  function hasVideo({ videos }: Feature): boolean {
    const { light, dark } = videos?.[locale.value] ?? {};
    return light !== undefined || dark !== undefined;
  }

  return () =>
    featuresStore.features.map((feature) => {
      const { name, description } = featureText(feature);
      return {
        id: feature.id,
        name,
        description,
        place: placeText(feature.id),
        hasVideo: hasVideo(feature),
      };
    });
}

export { useFeatureGuide };
export type { GuideEntry };
