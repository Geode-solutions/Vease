import {
  useDataManagerTabs,
  useOpenedObjects,
  useToolsRegistry,
} from "@vease/composables/ui_registry";
import { useUiOverlays, useUiPanels } from "@vease/composables/ui_overlays";

const useUserInterfaceStore = defineStore("userInterface", () => {
  const showDropZone = ref(false);
  const droppedFiles = ref<File[]>([]);
  const showButton = ref(false);
  const showStepImportMenu = ref(false);
  const tools = useToolsRegistry();
  const tabs = useDataManagerTabs();
  const overlays = useUiOverlays();
  const panels = useUiPanels();
  const openedObjects = useOpenedObjects(tools.activeTools, () => {
    overlays.setShowCreateTools(true);
  });

  // The panel is unmounted when it closes: it cannot forget the opened tool itself
  watch(overlays.showCreateTools, (shown) => {
    if (!shown) {
      openedObjects.closeOpenedObject();
    }
  });

  function setShowDropZone(value: boolean): void {
    showDropZone.value = value;
  }

  function setDroppedFiles(files: File[]): void {
    droppedFiles.value = files;
  }

  function setShowButton(value: boolean): void {
    showButton.value = value;
  }

  function toggleDrawer(): void {
    droppedFiles.value = [];
    overlays.showStepper.value = !overlays.showStepper.value;
  }

  return {
    ...tools,
    ...tabs,
    ...overlays,
    ...panels,
    ...openedObjects,
    showDropZone,
    droppedFiles,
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
  OpenedObject,
  ToolDefinition,
  ToolId,
} from "@vease/composables/ui_registry";
export { useUserInterfaceStore };
