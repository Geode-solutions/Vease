import { VIEWER_HIGHLIGHT_COLORS, VIEWER_SCENE_COLORS } from "@vease/utils/brand_themes";

// oxlint-disable-next-line import/no-default-export
export default defineAppConfig({
  ogwFront: {
    // Vease chrome follows the user's light/dark choice (see composables/color_theme.ts)
    chromeTheme: "inherit",
    orientationOverlay: true,
    // The map or satellite view under the georeferenced data is a Vease feature
    // Off until the terms of use cover it: the tile servers receive the user's IP and the project area
    basemap: false,
    // A new or reset scene takes the brand colors; a saved scene, or a color picked by the user, keeps its own
    sceneColors: VIEWER_SCENE_COLORS,
    // The viewer highlights with the brand accent
    highlightColors: VIEWER_HIGHLIGHT_COLORS,
  },
});
