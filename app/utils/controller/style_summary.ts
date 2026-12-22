// Local imports
import { isColorRGBA, rgbaToHex } from "@vease/utils/controller/color";

// The store names the controller API writes as its own params
const API_NAMES = new Map([
  ["colorMap", "colormap"],
  ["no_data_color", "noDataColor"],
  ["texture_name", "textureName"],
]);

// Whose keys are attribute names, never renamed
const ATTRIBUTE_CONFIGS = "storedConfigs";
const TIME_STEPS = "timeSteps";

function summarizeValue(value: unknown, parentKey?: string): unknown {
  // Only indices keyed by attribute names: nothing to convert
  if (parentKey === TIME_STEPS) {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item: unknown) => summarizeValue(item));
  }
  if (isColorRGBA(value)) {
    return rgbaToHex(value);
  }
  if (typeof value !== "object" || value === null) {
    return value;
  }
  const entries: [string, unknown][] = Object.entries(value);
  if (parentKey === ATTRIBUTE_CONFIGS) {
    return Object.fromEntries(entries.map(([name, config]) => [name, summarizeValue(config)]));
  }
  return Object.fromEntries(
    entries.map(([key, entry]) => [API_NAMES.get(key) ?? key, summarizeValue(entry, key)]),
  );
}

// The stored style of a data as the controller API gives it: hex colors and param names, as the style routes take them.
// Without the ids the store keeps with it: the caller asked for this data in this viewer
function styleSummary(style: object): unknown {
  const kept = Object.entries(style).filter(([key]) => key !== "data_id" && key !== "viewer_id");
  return summarizeValue(Object.fromEntries(kept));
}

export { styleSummary };
