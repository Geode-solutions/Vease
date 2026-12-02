import { useDataManagerTabs, useToolsRegistry } from "@vease/composables/ui_registry";
import { useUiOverlays, useUiPanels } from "@vease/composables/ui_overlays";
import type { ViewerId } from "@ogw_front/stores/viewers";

const useUserInterfaceStore = defineStore("userInterface", () => {
  const showDropZone = ref(false);
  const droppedFiles = ref<File[]>([]);
  // The viewer the files were dropped on, when they were dropped
  const dropViewerId = ref<ViewerId | undefined>(undefined);
  const showButton = ref(false);
  const showStepImportMenu = ref(false);
  const tools = useToolsRegistry();
  const tabs = useDataManagerTabs();
  const overlays = useUiOverlays();
  const panels = useUiPanels();

  function setShowDropZone(value: boolean): void {
    showDropZone.value = value;
  }

  function setDroppedFiles(files: File[], viewerId?: ViewerId): void {
    droppedFiles.value = files;
    dropViewerId.value = viewerId;
  }

  function setShowButton(value: boolean): void {
    showButton.value = value;
  }

  function toggleDrawer(): void {
    droppedFiles.value = [];
    dropViewerId.value = undefined;
    overlays.showStepper.value = !overlays.showStepper.value;
  }

  return {
    ...tools,
    ...tabs,
    ...overlays,
    ...panels,
    showDropZone,
    droppedFiles,
    dropViewerId,
    showButton,
    showStepImportMenu,
    setShowDropZone,
    setDroppedFiles,
    setShowButton,
    toggleDrawer,
  };
});

export type {
  DataManagerTab,
  DataManagerTabId,
  ToolDefinition,
  ToolId,
} from "@vease/composables/ui_registry";
export { useUserInterfaceStore };
