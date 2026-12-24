import type { FeatureGroup, FeatureId } from "@ogw_front/types/features";
import { DATA_STYLE_GROUP } from "@ogw_front/utils/data_style_features";
import { featureGroup } from "@ogw_front/utils/feature_ids";

const SCENE_GROUP = "scene";

// What to do first for a feature whose button is not on the page
const MESSAGES: Record<FeatureGroup, string> = {
  [DATA_STYLE_GROUP]: "featureSearch.onObject",
  [SCENE_GROUP]: "featureSearch.onScene",
  objectTree: "featureSearch.noObject",
  dataManager: "featureSearch.noObject",
  viewers: "featureSearch.singleViewer",
  view: "featureSearch.noObject",
};

// In the menu of an object or of the scene: only the user can open it
function isInContextMenu(id: FeatureId): boolean {
  return [DATA_STYLE_GROUP, SCENE_GROUP].includes(featureGroup(id));
}

function missingButtonMessage(id: FeatureId): string {
  return MESSAGES[featureGroup(id)] ?? "featureSearch.noViewer";
}

export { isInContextMenu, missingButtonMessage };
