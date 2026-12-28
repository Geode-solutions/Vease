// The features Vease presents: their card, their dot when they are new, and the search. Listed at build from the
// FeatureTooltip of the components, with their texts in the locale files, under `features.<id>`
import type { Feature, FeatureId, FeatureVideos, LocaleCode } from "@ogw_front/types/features";
import { FEATURES } from "#build/features";
import type { ToolDefinition } from "@vease/composables/ui_registry";
import type { ToolId } from "@vease/utils/extension_api/contract";

const ENGLISH = "en";
const FRENCH = "fr";
const IMPORT_FEATURE = "import.files";

function videosIn(id: FeatureId, language: LocaleCode): FeatureVideos[LocaleCode] {
  const video = `/features/${id}.${language}`;
  return { light: `${video}.light.webm`, dark: `${video}.dark.webm` };
}

// Recorded by its demo, in tests/demos/features
function withVideos(feature: Feature): Feature {
  const { id } = feature;
  return {
    ...feature,
    videos: { [ENGLISH]: videosIn(id, ENGLISH), [FRENCH]: videosIn(id, FRENCH) },
  };
}

const APP_FEATURES = FEATURES.map((feature) => withVideos(feature));

// "HorizonStack" is the tool of the feature "create.horizonStack"
function toolFeatureId(toolId: ToolId): FeatureId {
  return `create.${toolId.charAt(0).toLowerCase()}${toolId.slice(1)}`;
}

// A tool of the create tools panel. The tools of the extensions bring their own texts, and have no video
function toolFeature(tool: ToolDefinition): Feature {
  const feature = { id: toolFeatureId(tool.id), icon: tool.iconSource };
  const { title, summary, description, keywords, translations } = tool;
  if (title === undefined) {
    return withVideos(feature);
  }
  const { title: frenchTitle = title, ...frenchTexts } = translations?.[FRENCH] ?? {};
  return {
    ...feature,
    text: { name: title, summary, description, keywords },
    translations: { [FRENCH]: { name: frenchTitle, ...frenchTexts } },
  };
}

export { APP_FEATURES, IMPORT_FEATURE, toolFeature, toolFeatureId };
