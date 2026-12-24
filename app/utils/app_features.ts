// The features Vease presents: their card, their dot when they are new, and the search. Their texts are in
// The locale files (i18n/locales), here and in OpenGeodeWeb-Front, under `features.<id>`
import type { Feature, FeatureId, FeatureVideos, LocaleCode } from "@ogw_front/types/features";
import { DATA_STYLE_FEATURES } from "@ogw_front/utils/data_style_features";
import { SHELL_FEATURES } from "@vease/utils/shell_features";
import type { ToolDefinition } from "@vease/composables/ui_registry";
import type { ToolId } from "@vease/utils/extension_api/contract";
import { VIEWER_FEATURES } from "@ogw_front/utils/viewer_features";
import { VIEW_TOOLBAR_FEATURES } from "@ogw_front/utils/view_toolbar_features";

// A demo of tests/demos/features, by the name of its file
type DemoName = string;

const ENGLISH = "en";
const FRENCH = "fr";
const IMPORT_FEATURE = "import.files";
const THEME_FEATURE = "topBar.theme";

const DEMOS: Record<FeatureId, DemoName> = {
  "viewerTools.resetCamera": "resetCamera",
  "viewerTools.centerOnClick": "centerOnClick",
  "viewerTools.zoomToBox": "zoomToBox",
  "viewerTools.cameraOrientation": "cameraOrientation",
  "viewerTools.cameraManager": "cameraManager",
  "viewerTools.screenshot": "screenshot",
  "viewerTools.gridScale": "gridScale",
  "viewerTools.zScaling": "zScaling",
  "viewerTools.clippingPlanes": "clippingPlanes",
  "viewerTools.shrinkFilter": "shrinkFilter",
  "viewerTools.explodeFilter": "explodeFilter",
  "viewerTools.thresholdFilter": "thresholdFilter",
  "viewerTools.ruler": "ruler",
  "highlight.cells": "highlightOnHover",
  "highlight.points": "highlightOnHover",
  "dataStyle.visibility": "visibility",
  "dataStyle.visibility.model": "visibilityModel",
  "dataStyle.visibility.type": "visibilityType",
  "dataStyle.visibility.component": "visibilityComponent",
  "dataStyle.visibility.edges": "visibilityEdges",
  "dataStyle.visibility.points": "visibilityPoints",
  "dataStyle.width": "edgeWidth",
  "dataStyle.size": "pointSize",
  "dataStyle.coloring": "coloring",
  "dataStyle.coloring.type": "coloringType",
  "dataStyle.coloring.component": "coloringComponent",
  "dataStyle.coloring.constant": "coloringConstant",
  "dataStyle.coloring.random": "coloringRandom",
  "dataStyle.coloring.textures": "coloringTextures",
  "dataStyle.coloring.vertex": "coloringVertex",
  "dataStyle.coloring.edge": "coloringEdge",
  "dataStyle.coloring.cell": "coloringCell",
  "dataStyle.coloring.polygon": "coloringPolygon",
  "dataStyle.coloring.polyhedron": "coloringPolyhedron",
  "dataStyle.coloring.colorMap": "colorMap",
  "dataStyle.coloring.range": "colorRange",
  "dataStyle.coloring.noDataColor": "noDataColor",
  "dataStyle.coloring.timeStep": "timeStep",
  "dataStyle.opacity": "opacity",
  "viewers.one": "viewersOne",
  "viewers.two": "viewersTwo",
  "viewers.three": "viewersThree",
  "viewers.four": "viewersFour",
  "viewers.sync": "viewersSync",
  "viewers.link": "viewersLink",
  "objectTree.panel": "treePanel",
  "objectTree.models": "treeModels",
  "objectTree.search": "treeSearch",
  "objectTree.sort": "treeSort",
  "objectTree.filter": "treeFilter",
  "objectTree.fold": "treeFold",
  "objectTree.focus": "treeFocus",
  "objectTree.components": "treeComponents",
  "objectTree.physicalProperties": "treePhysicalProperties",
  "scene.background": "sceneBackground",
  "scene.font": "sceneFont",
  "scene.textColor": "sceneTextColor",
  "scene.orientationWidget": "sceneOrientationWidget",
  "view.projectCrs": "projectCrs",
  "view.compass": "compass",
  "project.import": "projectImport",
  "project.export": "projectExport",
  "sideBar.dataManager": "dataManager",
  "sideBar.extensions": "extensions",
  "sideBar.chat": "chat",
  "sideBar.activity": "activity",
  "dataManager.visibility": "dataVisibility",
  "dataManager.pictureInPicture": "dataPictureInPicture",
  "dataManager.focus": "dataFocus",
  "dataManager.isolate": "dataIsolate",
  [IMPORT_FEATURE]: "import",
  "create.point": "createPoint",
  "create.curve": "createCurve",
  "create.polygonalSurface": "createPolygonalSurface",
  "create.horizonStack": "createHorizonStack",
  [THEME_FEATURE]: "theme",
};

function demoVideos(demo: DemoName, language: LocaleCode): FeatureVideos[LocaleCode] {
  const video = `/features/${demo}.${language}`;
  return { light: `${video}.light.webm`, dark: `${video}.dark.webm` };
}

function withDemo(feature: Feature): Feature {
  const demo = DEMOS[feature.id];
  if (demo === undefined) {
    return feature;
  }
  return {
    ...feature,
    videos: { [ENGLISH]: demoVideos(demo, ENGLISH), [FRENCH]: demoVideos(demo, FRENCH) },
  };
}

const APP_FEATURES: Feature[] = [
  ...VIEW_TOOLBAR_FEATURES,
  ...DATA_STYLE_FEATURES,
  ...VIEWER_FEATURES,
  ...SHELL_FEATURES,
  { id: IMPORT_FEATURE, icon: "ph-file-arrow-up" },
  { id: THEME_FEATURE, icon: "ph-moon" },
].map((feature) => withDemo(feature));

// "HorizonStack" is the tool of the feature "create.horizonStack"
function toolFeatureId(toolId: ToolId): FeatureId {
  return `create.${toolId.charAt(0).toLowerCase()}${toolId.slice(1)}`;
}

// A tool of the create tools panel. The tools of the extensions bring their own texts
function toolFeature(tool: ToolDefinition): Feature {
  const feature = withDemo({ id: toolFeatureId(tool.id), icon: tool.iconSource });
  const { title, summary, description, keywords, translations } = tool;
  if (title === undefined) {
    return feature;
  }
  const { title: frenchTitle = title, ...frenchTexts } = translations?.[FRENCH] ?? {};
  return {
    ...feature,
    text: { name: title, summary, description, keywords },
    translations: { [FRENCH]: { name: frenchTitle, ...frenchTexts } },
  };
}

export { APP_FEATURES, DEMOS, IMPORT_FEATURE, THEME_FEATURE, toolFeature, toolFeatureId };
