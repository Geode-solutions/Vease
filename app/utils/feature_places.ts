// Where the features are in the interface, by group, or by feature when it is not with its group
import type { Count, Description } from "@ogw_front/types/ui";
import type { FeatureId, FeatureTarget } from "@ogw_front/types/features";
import { featureGroup } from "@ogw_front/utils/feature_ids";

// A key of the locale files
type MessageKey = string;

interface FeaturePlace {
  // In English: read by the chat, not displayed
  place: Description;
  // The name of the button that opens the group
  opener?: MessageKey;
  page?: string;
  // The menu of an object or of the scene: only the user can open it
  isContextMenu?: boolean;
  // What to do first when its button is not on the page
  missing?: MessageKey;
}

const TOP_BAR = "in the top bar";
const VIEWER_TOOLBAR = "in the toolbar on the right of the 3D view";
const VIEWERS_PAGE = "/";
const NO_OBJECT = "featureSearch.noObject";
const SINGLE_VIEWER = "featureSearch.singleViewer";
const NO_VIEWER = "featureSearch.noViewer";

const PLACES: Record<FeatureTarget, FeaturePlace> = {
  topBar: { place: TOP_BAR },
  project: { place: `in the menu "Project", ${TOP_BAR}` },
  import: { place: TOP_BAR, opener: "topBar.import" },
  create: { place: TOP_BAR, opener: "topBar.create" },
  sideBar: { place: "in the bar on the left of the window" },
  viewerTools: { place: VIEWER_TOOLBAR },
  highlight: { place: VIEWER_TOOLBAR, opener: "viewToolbar.highlight" },
  // Only the button of the current layout is missing
  viewers: {
    place: TOP_BAR,
    opener: "viewToolbar.viewersLayout",
    missing: "featureSearch.currentLayout",
  },
  "viewers.sync": { place: TOP_BAR, missing: SINGLE_VIEWER },
  "viewers.link": { place: "between two viewers", missing: SINGLE_VIEWER },
  dataStyle: {
    place:
      "in the menu opened by a right click on an object, in the 3D view or in the object tree, behind its button for the points, the edges or the style",
    isContextMenu: true,
    missing: "featureSearch.onObject",
  },
  scene: {
    place: "in the menu opened by a right click on the background of the 3D view",
    isContextMenu: true,
    missing: "featureSearch.onScene",
  },
  objectTree: {
    place: "in the objects tree on the left of the 3D view: its toolbar, or the row of an object",
    missing: NO_OBJECT,
  },
  view: { place: "in the bottom right corner of the 3D view", missing: NO_OBJECT },
  dataManager: {
    place: "in the page of the data manager, opened from the bar on the left of the window",
    page: "/data_manager",
    missing: NO_OBJECT,
  },
};

// By number of viewers, from one
const LAYOUT_FEATURES: FeatureId[] = [
  "viewers.one",
  "viewers.two",
  "viewers.three",
  "viewers.four",
];

function placeOf(id: FeatureId): FeaturePlace | undefined {
  return PLACES[id] ?? PLACES[featureGroup(id)];
}

function pageOf(id: FeatureId): string {
  return placeOf(id)?.page ?? VIEWERS_PAGE;
}

function isInContextMenu(id: FeatureId): boolean {
  return placeOf(id)?.isContextMenu === true;
}

function missingButtonMessage(id: FeatureId): MessageKey {
  return placeOf(id)?.missing ?? NO_VIEWER;
}

// The menu of the layouts only has the other ones
function isLayoutOf(id: FeatureId, viewerCount: Count): boolean {
  return LAYOUT_FEATURES[viewerCount - 1] === id;
}

export { isInContextMenu, isLayoutOf, missingButtonMessage, pageOf, placeOf };
