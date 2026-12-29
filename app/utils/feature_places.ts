import { FEATURE_PLACES, PANEL_FEATURES, type PanelState } from "#build/features";
import type { Count } from "@ogw_front/types/ui";
import type { FeatureId } from "@ogw_front/types/features";
import { VIEWERS_LAYOUTS } from "@ogw_front/utils/viewers_layouts";
import { featureGroup } from "@ogw_front/utils/feature_ids";

const MAIN_PAGE = "/";

interface FeaturePlace {
  page: string;
  // To show first
  panel?: PanelState;
}

// The groups behind the buttons of the menu of an object or of the scene: only the user can open it
const CONTEXT_MENU_GROUPS: ReadonlySet<string> = new Set(
  Object.values(PANEL_FEATURES)
    .flat()
    .map((id) => featureGroup(id)),
);

// Where to go for a feature without its button on the screen: a page rather than a panel
function placeOf(id: FeatureId, currentPage: string): FeaturePlace {
  const places = FEATURE_PLACES[id] ?? [];
  const onPages = places.filter(({ panel }) => panel === undefined);
  const inPanel = places.find(({ panel }) => panel !== undefined);
  if (onPages.length === 0 && inPanel) {
    return { page: currentPage, ...inPanel };
  }
  const { page = MAIN_PAGE } =
    onPages.find((place) => place.page === currentPage) ?? onPages[0] ?? {};
  return { page };
}

function isInContextMenu(id: FeatureId): boolean {
  return CONTEXT_MENU_GROUPS.has(featureGroup(id));
}

// The menu of the layouts only has the other ones
function isLayoutOf(id: FeatureId, viewerCount: Count): boolean {
  return VIEWERS_LAYOUTS.some(({ viewers, feature }) => viewers === viewerCount && feature === id);
}

export { isInContextMenu, isLayoutOf, placeOf };
