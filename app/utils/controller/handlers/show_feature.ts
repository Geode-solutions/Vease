// Local imports
import type { Description, Title } from "@ogw_front/types/ui";
import { isInContextMenu, isLayoutOf } from "@vease/utils/feature_places";
import { ControllerError } from "@vease/utils/controller/errors";
import type { FeatureId } from "@ogw_front/types/features";
import { useFeatureGuide } from "@vease/composables/feature_guide";
import { useFeaturesStore } from "@ogw_front/stores/features";
import { useReachFeature } from "@vease/composables/open_feature";
import { useViewersStore } from "@ogw_front/stores/viewers";

interface ShowFeatureParams {
  featureId: FeatureId;
  mode: "highlight" | "video";
}

interface ShownFeature {
  name: Title;
  place: Description;
  isOnPage: boolean;
}

async function highlightFeature(id: FeatureId, name: Title): Promise<boolean> {
  const isOnPage = await useReachFeature()(id);
  // A context menu shows the way once the user opens it
  if (!isOnPage && !isInContextMenu(id)) {
    throw new ControllerError(
      `"${name}" has no button on the page: it needs an open viewer, and some data or several viewers for some features`,
    );
  }
  if (isLayoutOf(id, useViewersStore().viewers.length)) {
    throw new ControllerError(`"${name}" is already the layout of the viewers: nothing to click`);
  }
  useFeaturesStore().guideTo(id);
  return isOnPage;
}

async function showFeature(params: unknown): Promise<ShownFeature> {
  // oxlint-disable-next-line no-unsafe-type-assertion -- params are validated by the route schema
  const { featureId, mode } = params as ShowFeatureParams;
  const guide = useFeatureGuide()();
  const entry = guide.find(({ id }) => id === featureId);
  if (entry === undefined) {
    const ids = guide.map(({ id }) => id).join(", ");
    throw new ControllerError(`Unknown feature "${featureId}". The features are: ${ids}`);
  }
  const { name, place, hasVideo } = entry;
  if (mode === "highlight") {
    return { name, place, isOnPage: await highlightFeature(featureId, name) };
  }
  if (!hasVideo) {
    throw new ControllerError(`"${name}" has no video: highlight it instead`);
  }
  useFeaturesStore().enlargedVideo = { feature: featureId, start: 0 };
  return { name, place, isOnPage: true };
}

export { showFeature };
