// The features Vease presents: their card, their dot when they are new, and the search. Listed at build from the
// FeatureTooltip of the components, with their texts in the locale files, under `features.<id>`
import type { Feature, FeatureId } from "@ogw_front/types/features";
import { LANGUAGE_CODES, type LocaleCode } from "@ogw_shared/languages";
import { FEATURES } from "#build/features";
import type { ToolDefinition } from "@vease/composables/ui_registry";
import type { ToolId } from "@vease/utils/extension_api/contract";
import type { Url } from "@ogw_front/types/files";
import { VIDEO_FILES } from "#build/feature_videos";

const VIDEOS: ReadonlySet<string> = new Set(VIDEO_FILES);

function videoUrl(id: FeatureId, language: LocaleCode, theme: "light" | "dark"): Url | undefined {
  const file = `${id}.${language}.${theme}.webm`;
  return VIDEOS.has(file) ? `/features/${file}` : undefined;
}

// Recorded by its demo, in tests/demos/features
function withVideos(feature: Feature): Feature {
  const { id } = feature;
  return {
    ...feature,
    videos: Object.fromEntries(
      LANGUAGE_CODES.map((language) => [
        language,
        { light: videoUrl(id, language, "light"), dark: videoUrl(id, language, "dark") },
      ]),
    ),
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
  const { id, extensionPath, title = id, summary, description, keywords, translations = {} } = tool;
  if (tool.title === undefined && extensionPath === undefined) {
    return withVideos(feature);
  }
  return {
    ...feature,
    text: { name: title, summary, description, keywords },
    translations: Object.fromEntries(
      Object.entries(translations).map(([language, { title: name = title, ...texts }]) => [
        language,
        { name, ...texts },
      ]),
    ),
  };
}

export { APP_FEATURES, toolFeature, toolFeatureId };
