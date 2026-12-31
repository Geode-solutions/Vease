import type { Description, Message, Title } from "@ogw_front/types/ui";
import type { FeatureId } from "@ogw_front/types/features";
import { useFeaturesStore } from "@ogw_front/stores/features";

const NO_VIEWER = "featureSearch.noViewer";

interface FeaturePlaceTexts {
  // Where its button is
  placeText: (id: FeatureId) => Description;
  // What to do first when its button is not on the page
  missingButtonText: (id: FeatureId, name: Title) => Message;
}

// The texts of the locale files under `featurePlaces.<group>`, or under a feature that is not with its group
function useFeaturePlaceTexts(): FeaturePlaceTexts {
  const { $i18n } = useNuxtApp();
  const featuresStore = useFeaturesStore();

  function closestKey(id: FeatureId, field: "place" | "missing"): string | undefined {
    return featuresStore
      .targetsOf(id)
      .map((target) => `featurePlaces.${target}.${field}`)
      .find((key) => $i18n.te(key));
  }

  function placeText(id: FeatureId): Description {
    const key = closestKey(id, "place");
    if (key === undefined) {
      return "";
    }
    return $i18n.t(key);
  }

  function missingButtonText(id: FeatureId, name: Title): Message {
    return $i18n.t(closestKey(id, "missing") ?? NO_VIEWER, { name });
  }

  return { placeText, missingButtonText };
}

export { useFeaturePlaceTexts };
