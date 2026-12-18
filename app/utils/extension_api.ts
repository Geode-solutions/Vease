import {
  type ToolDefinition,
  type ToolId,
  useUserInterfaceStore,
} from "@vease/stores/user_interface";
import { importItem, importItems } from "@vease/utils/extension_imports";
import { Database } from "@geode/opengeodeweb-front/internal/database/database.js";
import back_schemas from "@geode/opengeodeweb-back/opengeodeweb_back_typed_schemas.js";
import { deleteData } from "@vease/utils/data_actions";
import { getInfraStore } from "@vease/utils/external_stores";
import { renderEveryViewer } from "@ogw_front/utils/render_every_viewer";
// oxlint-disable-next-line eslint/no-duplicate-imports
import { useHybridViewerStore } from "@ogw_front/stores/hybrid_viewer";
import { useTreeviewStore } from "@ogw_front/stores/treeview";
import vease_back_schemas from "@geode/vease-back/vease_back_typed_schemas.js";

import type { ExtensionId, MicroserviceId, StoreId } from "@ogw_front/types/identifiers";
import { type RegisterableStore, useAppStore } from "@ogw_front/stores/app";
import { type ViewerId, useViewersStore } from "@ogw_front/stores/viewers";
import type { DataId } from "@geode/opengeodeweb-microservice/schema_types";
import { useDataStore } from "@ogw_front/stores/data";

export const VeaseExtensionAPI = {
  registerTool(extensionId: ExtensionId, toolDefinition: ToolDefinition): void {
    if (!toolDefinition.id) {
      throw new Error("Tool definition must have an id");
    }
    if (toolDefinition.component === undefined) {
      throw new Error("Tool definition must have a component");
    }
    useUserInterfaceStore().registerToolComponent(toolDefinition, extensionId);
  },

  unregisterTool(toolId: ToolId): void {
    useUserInterfaceStore().unregisterTool(toolId);
  },

  unregisterToolsByExtension(extensionId: ExtensionId): void {
    useUserInterfaceStore().unregisterToolsByExtension(extensionId);
  },

  getSchemas(): {
    opengeodeweb_back: typeof back_schemas.opengeodeweb_back;
    vease_back: typeof vease_back_schemas.vease_back;
  } {
    return {
      opengeodeweb_back: back_schemas.opengeodeweb_back,
      vease_back: vease_back_schemas.vease_back,
    };
  },

  importItem,
  importItems,

  // The data leaves the project: every viewer drops it, as it does for the app's own deletions
  async deleteData(dataId: DataId): Promise<void> {
    await deleteData(dataId);
  },

  registerStore(store: unknown): void {
    const appStore = useAppStore();
    // oxlint-disable-next-line no-unsafe-type-assertion -- this is the trusted API boundary; extension-provided stores are expected to match RegisterableStore.
    appStore.registerStore(store as RegisterableStore);
  },

  unregisterStore(storeId: StoreId): void {
    const appStore = useAppStore();
    appStore.unregisterStore(storeId);
  },

  get userInterfaceStore(): ReturnType<typeof useUserInterfaceStore> {
    return useUserInterfaceStore();
  },

  get DataBaseStore(): ReturnType<typeof useDataStore> {
    return useDataStore();
  },

  // Functions of the viewer, which the extensions take out of the API
  getHybridViewerStore: (viewerId: ViewerId): ReturnType<typeof useHybridViewerStore> =>
    useHybridViewerStore(viewerId),

  getTreeviewStore: (viewerId: ViewerId): ReturnType<typeof useTreeviewStore> =>
    useTreeviewStore(viewerId),

  // Every viewer shows all the data of the project
  viewerIds: (): ViewerId[] => [...useViewersStore().viewerIdList],

  // A change to the shared data shows in every viewer once each one rendered
  async renderEveryViewer(): Promise<void> {
    await renderEveryViewer();
  },

  get ViewersStore(): ReturnType<typeof useViewersStore> {
    return useViewersStore();
  },

  get AppStore(): ReturnType<typeof useAppStore> {
    return useAppStore();
  },

  get Database(): typeof Database {
    return Database;
  },

  async register_microservice(store: unknown): Promise<void> {
    const infraStore = getInfraStore();
    infraStore.register_microservice(store);
    await infraStore.create_connection();
  },
  unregister_microservice(id: MicroserviceId): void {
    const infraStore = getInfraStore();
    infraStore.unregister_microservice(id);
  },
};
