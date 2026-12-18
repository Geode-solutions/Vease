import type { ExtensionAPI, ExtensionTab, ExtensionTool } from "./contract";
import type { ExtensionContext } from "@ogw_front/stores/app";
import { useUserInterfaceStore } from "@vease/stores/user_interface";

// The tab DataManagerHeader.vue draws itself: it is not in the registry
const DATA_TAB_ID = "data";

// Extensions are not always type checked
function checkDefinition(
  kind: "Tab" | "Tool",
  { id, component }: { id: string; component?: unknown },
): void {
  if (!id) {
    throw new Error(`${kind} definition must have an id`);
  }
  if (component === undefined) {
    throw new Error(`${kind} definition must have a component`);
  }
}

function createTools({ id: extensionId }: ExtensionContext): {
  tools: ExtensionAPI["tools"];
  dispose: () => void;
} {
  function register(tool: ExtensionTool): void {
    checkDefinition("Tool", tool);
    const userInterfaceStore = useUserInterfaceStore();
    const existing = userInterfaceStore.toolsDefinitions.find(({ id }) => id === tool.id);
    if (existing !== undefined && existing.extensionPath !== extensionId) {
      throw new Error(`The tool "${tool.id}" already exists`);
    }
    userInterfaceStore.registerToolComponent({ ...tool, extensionPath: extensionId });
  }

  return {
    tools: {
      register,
      open: (): void => {
        useUserInterfaceStore().setShowCreateTools(true);
      },
      close: (): void => {
        useUserInterfaceStore().setShowCreateTools(false);
      },
    },
    dispose: (): void => {
      useUserInterfaceStore().unregisterToolsByExtension(extensionId);
    },
  };
}

function createTabs({ id: extensionId }: ExtensionContext): {
  tabs: ExtensionAPI["tabs"];
  dispose: () => void;
} {
  function register(tab: ExtensionTab): void {
    checkDefinition("Tab", tab);
    const userInterfaceStore = useUserInterfaceStore();
    const existing = userInterfaceStore.dataManagerTabs.find(({ id }) => id === tab.id);
    const isTaken = existing !== undefined && existing.extensionId !== extensionId;
    if (isTaken || tab.id === DATA_TAB_ID) {
      throw new Error(`The tab "${tab.id}" already exists`);
    }
    userInterfaceStore.registerDataManagerTab({ ...tab, extensionId });
  }

  return {
    tabs: { register },
    dispose: (): void => {
      useUserInterfaceStore().unregisterTabsByExtension(extensionId);
    },
  };
}

export { createTabs, createTools };
