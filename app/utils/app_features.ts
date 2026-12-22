// The features Vease presents: their card, their dot when they are new, and the search. Their texts are in
// The locale files (i18n/locales), here and in OpenGeodeWeb-Front, under `features.<id>`
import type { AppVersion, Feature, FeatureId } from "@ogw_front/types/features";
import type { ToolDefinition } from "@vease/composables/ui_registry";
import { VIEW_TOOLBAR_FEATURES } from "@ogw_front/utils/view_toolbar_features";

// A demo of tests/demos/features, by the name of its file
type DemoName = string;

interface Release {
  // The version of Vease that introduced the feature
  since: AppVersion;
  // Its own name, unless it is shown by the demo of another feature. None: its card has no video
  demo?: DemoName;
}

const FRENCH = "fr";
const CREATE_FEATURE = "create";

const RELEASES: Record<FeatureId, Release> = {
  resetCamera: { since: "1.12.0", demo: "resetCamera" },
  centerOnClick: { since: "1.26.1", demo: "centerOnClick" },
  zoomToBox: { since: "1.49.0", demo: "zoomToBox" },
  highlightOnHover: { since: "1.28.2", demo: "highlightOnHover" },
  cameraOrientation: { since: "1.26.0", demo: "cameraOrientation" },
  cameraManager: { since: "1.26.1", demo: "cameraManager" },
  screenshot: { since: "0.6.1", demo: "screenshot" },
  gridScale: { since: "1.35.0", demo: "gridScale" },
  zScaling: { since: "1.11.6", demo: "zScaling" },
  clippingPlanes: { since: "1.41.0", demo: "clippingPlanes" },
  shrinkFilter: { since: "1.44.0", demo: "shrinkFilter" },
  explodeFilter: { since: "1.52.0", demo: "explodeFilter" },
  thresholdFilter: { since: "1.48.0", demo: "thresholdFilter" },
  ruler: { since: "1.45.1", demo: "ruler" },
  import: { since: "0.3.1", demo: "import" },
  create: { since: "1.16.0", demo: "createCurve" },
  createPoint: { since: "1.16.0" },
  createCurve: { since: "1.28.0", demo: "createCurve" },
  createPolygonalSurface: { since: "1.30.0" },
  createHorizonStack: { since: "1.59.0" },
};

function withRelease(feature: Feature): Feature {
  const { since, demo } = RELEASES[feature.id] ?? {};
  if (demo === undefined) {
    return { ...feature, since };
  }
  const video = { light: `/features/${demo}.light.webm`, dark: `/features/${demo}.dark.webm` };
  return { ...feature, since, video };
}

const APP_FEATURES: Feature[] = [
  ...VIEW_TOOLBAR_FEATURES,
  { id: "import", icon: "ph-file-arrow-up" },
  { id: CREATE_FEATURE, icon: "ph-shapes" },
].map((feature) => withRelease(feature));

// A tool of the create tools panel. The tools of the extensions bring their own texts
function toolFeature(tool: ToolDefinition): Feature {
  const feature = withRelease({
    id: `${CREATE_FEATURE}${tool.id}`,
    icon: tool.iconSource,
    parent: CREATE_FEATURE,
    isNew: tool.isNew,
  });
  const { title, description = "", keywords = [], translations } = tool;
  if (title === undefined) {
    return feature;
  }
  const { title: frenchTitle = title, ...frenchTexts } = translations?.[FRENCH] ?? {};
  return {
    ...feature,
    text: { name: title, description, keywords },
    translations: { [FRENCH]: { name: frenchTitle, ...frenchTexts } },
  };
}

export { APP_FEATURES, CREATE_FEATURE, RELEASES, toolFeature };
