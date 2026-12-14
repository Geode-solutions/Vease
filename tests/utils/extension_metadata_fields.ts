// Local imports
import type { Extension as ExtensionMetadataSource } from "@vease/composables/extension_metadata";
import type { ToolDefinition } from "@vease/stores/user_interface";

function extensionStringField(
  ext: ExtensionMetadataSource,
  key: "name" | "description" | "version",
): string | undefined {
  const value = ext[key];
  return typeof value === "string" ? value : undefined;
}

function isToolDefinitionArray(value: unknown): value is ToolDefinition[] {
  return Array.isArray(value);
}

export { extensionStringField, isToolDefinitionArray };
