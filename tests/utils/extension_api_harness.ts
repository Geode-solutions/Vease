// Third party imports
import { type Component, markRaw } from "vue";
import { type ExtensionContext, useAppStore } from "@ogw_front/stores/app";
import { type Mock, vi } from "vitest";
import { type ViewerId, useViewersStore } from "@ogw_front/stores/viewers";
import type { Bounds } from "@ogw_front/types/geometry";
import type { DataItem } from "@ogw_front/stores/data";
import { Dexie } from "dexie";
import { Status } from "@ogw_front/utils/status";
import { useHybridViewerStore } from "@ogw_front/stores/hybrid_viewer";
import { useInfraStore } from "@ogw_front/stores/infra";

// Local imports
import type { ExtensionAPI, ExtensionMicroservice } from "@vease/utils/extension_api/contract";
import { useUserInterfaceStore } from "@vease/stores/user_interface";

const MODELING: ExtensionContext = {
  id: "modeling",
  version: "2.0.0",
  port: "5001",
  serverPort: "3001",
};
const OTHER: ExtensionContext = {
  id: "other",
  version: "1.0.0",
  port: "5002",
  serverPort: undefined,
};

const COMPONENT: Component = markRaw({ render: (): undefined => undefined });

const ITEM: DataItem = {
  data_id: "data-1",
  geode_id: "geode-1",
  name: "points",
  viewer_object_type: "mesh",
  geode_object_type: "PointSet3D",
  visible: true,
  created_at: "2026-12-16",
};

interface FakeMicroservice extends ExtensionMicroservice {
  connect: Mock<() => Promise<void>>;
  start_request: Mock<() => void>;
  stop_request: Mock<() => void>;
}

function fakeMicroservice(id: string): FakeMicroservice {
  return {
    $id: id,
    status: Status.NOT_CONNECTED,
    base_url: `/${id}`,
    connect: vi.fn<() => Promise<void>>().mockResolvedValue(undefined),
    start_request: vi.fn<() => void>(),
    stop_request: vi.fn<() => void>(),
  };
}

type HybridViewerStore = ReturnType<typeof useHybridViewerStore>;

interface DrawnActor {
  bounds: Bounds;
  visible?: boolean;
}

function openViewers(viewerIds: ViewerId[]): void {
  useViewersStore().viewers = viewerIds.map((id) => ({ id, name: id, view_id: id }));
}

// Replaces what the viewer draws. The hybrid viewer keeps it across pinias: each test sets its own
function drawActors(viewerId: ViewerId, actors: Record<string, DrawnActor>): void {
  const { hybridDb } = useHybridViewerStore(viewerId);
  for (const dataId of Object.keys(hybridDb)) {
    Reflect.deleteProperty(hybridDb, dataId);
  }
  for (const [dataId, { bounds, visible = true }] of Object.entries(actors)) {
    Reflect.set(hybridDb, dataId, {
      actor: { getBounds: (): Bounds => bounds, getVisibility: (): boolean => visible },
    });
  }
}

interface ViewerSpies {
  focus: Mock<HybridViewerStore["focusCameraOnObject"]>;
  render: Mock<HybridViewerStore["remoteRender"]>;
}

// What the viewer is asked, without moving its camera nor calling the viewer microservice
function spyViewer(viewerId: ViewerId): ViewerSpies {
  const store = useHybridViewerStore(viewerId);
  return {
    focus: vi.spyOn(store, "focusCameraOnObject").mockResolvedValue(undefined),
    render: vi.spyOn(store, "remoteRender").mockResolvedValue(undefined),
  };
}

function isStore(value: unknown): boolean {
  return typeof value === "object" && value !== null && "$id" in value;
}

// The paths of the api that give a store
function exposedStores(api: ExtensionAPI): string[] {
  return Object.entries(api).flatMap(([name, group]: [string, object]) =>
    Object.entries({ group, ...group })
      .filter(([, value]) => isStore(value))
      .map(([key]) => `${name}.${key}`),
  );
}

// One of each thing an extension can register, named after it
async function registerEverything(api: ExtensionAPI, { id }: ExtensionContext): Promise<void> {
  api.tools.register({ id: `${id}_tool`, component: COMPONENT });
  api.tabs.register({ id: `${id}_tab`, component: COMPONENT });
  api.stores.register({
    $id: `${id}_store`,
    snapshotVersion: 1,
    exportStores: vi.fn<() => Promise<unknown>>().mockResolvedValue({}),
  });
  await api.microservice.register(fakeMicroservice(`${id}_service`));
  await api.database.addTables({ tags: "id" });
}

interface Registrations {
  tools: string[];
  tabs: string[];
  microservices: string[];
  stores: string[];
  database: boolean;
}

// What the app still holds of what registerEverything registered
async function registeredBy({ id }: ExtensionContext): Promise<Registrations> {
  const { toolsDefinitions, dataManagerTabs } = useUserInterfaceStore();
  const appStore = useAppStore();
  // Only the stores of an enabled extension are owned
  Reflect.set(appStore, "loadedExtensions", new Map([[id, { enabled: true }]]));
  return {
    tools: toolsDefinitions.filter((tool) => tool.extensionPath === id).map((tool) => tool.id),
    tabs: dataManagerTabs.filter((tab) => tab.extensionId === id).map((tab) => tab.id),
    microservices: useInfraStore()
      .microservices.map(({ $id }) => $id)
      .filter((storeId) => storeId.startsWith(id)),
    stores: Object.keys(appStore.extensionOwners()[id] ?? {}),
    database: await Dexie.exists(`extension_${id}`),
  };
}

export {
  COMPONENT,
  ITEM,
  MODELING,
  OTHER,
  drawActors,
  exposedStores,
  fakeMicroservice,
  openViewers,
  registerEverything,
  registeredBy,
  spyViewer,
};
