import { useDataManagerTabs, useToolsRegistry } from "@vease/composables/ui_registry";
import { useUiOverlays, useUiPanels } from "@vease/composables/ui_overlays";
import type { SceneId } from "@ogw_front/stores/scenes";

const useUserInterfaceStore = defineStore("userInterface", () => {
  const showDropZone = ref(false);
  const droppedFiles = ref<File[]>([]);
  // The scene the files were dropped on, when they were dropped
  const dropSceneId = ref<SceneId | undefined>(undefined);
  const showButton = ref(false);
  const showStepImportMenu = ref(false);
  const tools = useToolsRegistry();
  const tabs = useDataManagerTabs();
  const overlays = useUiOverlays();
  const panels = useUiPanels();

  function setShowDropZone(value: boolean): void {
    showDropZone.value = value;
  }

  function setDroppedFiles(files: File[], sceneId?: SceneId): void {
    droppedFiles.value = files;
    dropSceneId.value = sceneId;
  }

  function setShowButton(value: boolean): void {
    showButton.value = value;
  }

  function toggleDrawer(): void {
    droppedFiles.value = [];
    dropSceneId.value = undefined;
    overlays.showStepper.value = !overlays.showStepper.value;
  }

  return {
    ...tools,
    ...tabs,
    ...overlays,
    ...panels,
    showDropZone,
    droppedFiles,
    dropSceneId,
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
