import type { ExtensionTab, ExtensionTool, ToolId } from "@vease/utils/extension_api/contract";
import type { DataId } from "@geode/opengeodeweb-microservice/schema_types";
import type { ExtensionId } from "@ogw_front/types/identifiers";
import type { IconName } from "@ogw_front/types/ui";
import type { OpenObjectDetail } from "@ogw_front/utils/openable_objects";
import { consola } from "consola";
import { useExtensionsStore } from "@vease/stores/extensions";

interface ToolDefinition extends Omit<ExtensionTool, "component"> {
  component: unknown;
  // The extension it belongs to, none for a tool of Vease
  extensionPath?: ExtensionId;
  [key: string]: unknown;
}

// A data of the object tree opened in the tool that opens its type
interface OpenedObject {
  toolId: ToolId;
  // None for a tool opened from the search
  dataId?: DataId;
}

interface DataManagerTab extends Omit<ExtensionTab, "component"> {
  component: unknown;
  // The extension it belongs to, none for a tab of Vease
  extensionId?: ExtensionId;
  props?: Record<string, unknown>;
  [key: string]: unknown;
}

// Icon type and names of the extension API before the Phosphor icons (Vease 2): "mdi" is still read as "icon", but
// MDI icon names have no glyph anymore: they are drawn as the generic extension icon, and reported so the extension
// Can move to Phosphor names (ph-...)
const LEGACY_ICON_TYPE = "mdi";
const FONT_ICON_TYPE = "icon";
const LEGACY_ICON_PREFIX = "mdi-";
const EXTENSION_ICON = "ph-puzzle-piece";

function currentIcon<Icon>(owner: string, icon: Icon): Icon | IconName {
  if (typeof icon !== "string" || !icon.startsWith(LEGACY_ICON_PREFIX)) {
    return icon;
  }
  consola.warn(
    `[userInterfaceStore] ${owner}: "${icon}" is an MDI icon, use a Phosphor icon name (ph-...)`,
  );
  return EXTENSION_ICON;
}

function withCurrentIcon(toolDefinition: ToolDefinition): ToolDefinition {
  const current = {
    ...toolDefinition,
    iconSource: currentIcon(`Tool ${toolDefinition.id}`, toolDefinition.iconSource),
  };
  if (toolDefinition.iconType === LEGACY_ICON_TYPE) {
    consola.warn(
      `[userInterfaceStore] Tool ${toolDefinition.id}: iconType "mdi" is deprecated, use "icon"`,
    );
    current.iconType = FONT_ICON_TYPE;
  }
  return current;
}

function upsertById<Item extends { id: string }>(list: Ref<Item[]>, newDefinition: Item): void {
  const existingIndex = list.value.findIndex((entry) => entry.id === newDefinition.id);
  if (existingIndex === -1) {
    list.value.push(newDefinition);
  } else {
    list.value[existingIndex] = newDefinition;
  }
}

interface ToolsRegistry {
  toolsDefinitions: Ref<ToolDefinition[]>;
  activeTools: ComputedRef<ToolDefinition[]>;
  registerToolComponent: (toolDefinition: ToolDefinition, extensionPath?: ExtensionId) => void;
  unregisterToolsByExtension: (extensionPath: ExtensionId) => void;
}

function useToolsRegistry(): ToolsRegistry {
  const toolsDefinitions = ref<ToolDefinition[]>([]);

  function registerToolComponent(
    toolDefinition: ToolDefinition,
    extensionPath?: ExtensionId,
  ): void {
    const { id, component, ...rest } = withCurrentIcon(toolDefinition);
    upsertById(toolsDefinitions, { id, component, extensionPath, ...rest });
  }

  function unregisterToolsByExtension(extensionPath: ExtensionId): void {
    const beforeCount = toolsDefinitions.value.length;
    toolsDefinitions.value = toolsDefinitions.value.filter(
      (tool) => tool.extensionPath !== extensionPath,
    );
    const removedCount = beforeCount - toolsDefinitions.value.length;
    consola.info(
      `[userInterfaceStore] Removed ${removedCount} tools from extension: ${extensionPath}`,
    );
  }

  function getActiveTools(): ToolDefinition[] {
    const extensionsStore = useExtensionsStore();
    return toolsDefinitions.value.filter((tool) => {
      if (tool.extensionPath === undefined || tool.extensionPath === "") {
        return true;
      }
      return extensionsStore.getExtensionEnabled(tool.extensionPath);
    });
  }

  const activeTools = computed(getActiveTools);

  return {
    toolsDefinitions,
    activeTools,
    registerToolComponent,
    unregisterToolsByExtension,
  };
}

interface OpenedObjects {
  openedObject: Ref<OpenedObject | undefined>;
  openObject: (item: OpenObjectDetail) => boolean;
  openTool: (toolId: ToolId) => void;
  closeOpenedObject: () => void;
}

// A data of the object tree is opened in the active tool that opens its type
function useOpenedObjects(
  activeTools: ComputedRef<ToolDefinition[]>,
  showTools: () => void,
): OpenedObjects {
  const openedObject = ref<OpenedObject | undefined>(undefined);

  // False when no active tool opens the data type
  function openObject(item: OpenObjectDetail): boolean {
    const tool = activeTools.value.find((activeTool) => {
      const openedTypes: unknown[] = activeTool.opens ?? [];
      return openedTypes.includes(item.geode_object_type);
    });
    if (tool === undefined || typeof item.id !== "string") {
      return false;
    }
    openedObject.value = { toolId: tool.id, dataId: item.id };
    showTools();
    return true;
  }

  function openTool(toolId: ToolId): void {
    openedObject.value = { toolId };
    showTools();
  }

  function closeOpenedObject(): void {
    openedObject.value = undefined;
  }

  return { openedObject, openObject, openTool, closeOpenedObject };
}

interface DataManagerTabs {
  dataManagerTabs: Ref<DataManagerTab[]>;
  activeDataManagerTabs: ComputedRef<DataManagerTab[]>;
  registerDataManagerTab: (tabDefinition: DataManagerTab) => void;
  unregisterTabsByExtension: (extensionId: ExtensionId) => void;
}

function useDataManagerTabs(): DataManagerTabs {
  const dataManagerTabs = ref<DataManagerTab[]>([]);

  function registerDataManagerTab(tabDefinition: DataManagerTab): void {
    const icon = currentIcon(`Data manager tab ${tabDefinition.id}`, tabDefinition.icon);
    const { id, component, ...rest } = { ...tabDefinition, icon };
    upsertById(dataManagerTabs, { id, component, ...rest });
  }

  function unregisterTabsByExtension(extensionId: ExtensionId): void {
    dataManagerTabs.value = dataManagerTabs.value.filter((tab) => tab.extensionId !== extensionId);
  }

  // A disabled extension is not saved: its tab is hidden, like its tools, so that nothing is done there
  const activeDataManagerTabs = computed(() => {
    const extensionsStore = useExtensionsStore();
    return dataManagerTabs.value.filter(
      ({ extensionId }) =>
        extensionId === undefined || extensionsStore.getExtensionEnabled(extensionId),
    );
  });

  return {
    dataManagerTabs,
    activeDataManagerTabs,
    registerDataManagerTab,
    unregisterTabsByExtension,
  };
}

export type { DataManagerTab, OpenedObject, ToolDefinition };
export type { DataManagerTabId, ToolId } from "@vease/utils/extension_api/contract";
export { useDataManagerTabs, useOpenedObjects, useToolsRegistry };
