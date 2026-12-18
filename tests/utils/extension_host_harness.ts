// Third party imports
import { type Pinia, createPinia, setActivePinia } from "pinia";
import { createApp } from "vue";
import { vi } from "vitest";

// Local imports
import { API_VERSION, type ExtensionAPI } from "@vease/utils/extension_api/contract";
import type { ExtensionContext, ExtensionHost } from "@ogw_front/stores/app";
import { MODULES_GLOBAL } from "@vease/utils/extension_runtime/modules";
import { createExtensionHost } from "@vease/utils/extension_runtime/host";

// A store with a state, and a counter of the scopes it is disposed with
const STORE_MODULE = `
import { defineStore } from "pinia";
import { onScopeDispose } from "vue";
export const disposals = [];
export const useCounter = defineStore("counter", () => {
  onScopeDispose(() => { disposals.push("counter"); });
  return { count: 0 };
});
`;

// A store whose disposal throws
const FAILING_STORE_MODULE = `
import { defineStore } from "pinia";
import { onScopeDispose } from "vue";
export const useFailing = defineStore("failing", () => {
  onScopeDispose(() => { throw new Error("store disposal failed"); });
  return { count: 0 };
});
`;

// An extension that keeps its notes in a store of its own, and saves them in projects
const NOTES_EXTENSION = `
import { defineStore } from "pinia";
export const metadata = { id: "notes", apiVersion: ${JSON.stringify(API_VERSION)} };
const useNotes = defineStore("notes", { state: () => ({ items: [] }) });
export async function install(api) {
  api.stores.register({
    $id: "notes",
    snapshotVersion: 1,
    exportStores: async () => ({ items: useNotes().items }),
  });
  useNotes();
}
`;

const NOTES_CONTEXT: ExtensionContext = {
  id: "notes",
  version: "1.0.0",
  port: "5001",
  serverPort: undefined,
};

interface TestHost {
  host: ExtensionHost;
  hostPinia: Pinia;
}

// A real pinia: a testing pinia ignores the pinia a store is asked for, so every store would land in it
function createTestHost(): TestHost {
  const hostPinia = createPinia();
  const app = createApp({ render: () => undefined });
  app.use(hostPinia);
  setActivePinia(hostPinia);
  return { host: createExtensionHost(app, hostPinia), hostPinia };
}

function isExtensionAPI(api: unknown): api is ExtensionAPI {
  return typeof api === "object" && api !== null && "stores" in api && "tools" in api;
}

function toExtensionAPI(api: unknown): ExtensionAPI {
  if (!isExtensionAPI(api)) {
    throw new TypeError("The runtime gave no extension api");
  }
  return api;
}

async function importExtensionCode(code: string): Promise<Record<string, unknown>> {
  const loaded: unknown = await import(
    /* @vite-ignore */
    `data:text/javascript,${encodeURIComponent(code)}`
  );
  if (typeof loaded !== "object" || loaded === null) {
    throw new TypeError("The extension code is not a module");
  }
  return Object.fromEntries(Object.entries(loaded));
}

// The store an extension module exports under this name, used the way the extension would
function useExtensionStore(module: Record<string, unknown>, name: string): object {
  const useStore = module[name];
  if (typeof useStore !== "function") {
    throw new TypeError(`The module exports no store named ${name}`);
  }
  const store: unknown = Reflect.apply(useStore, undefined, []);
  if (typeof store !== "object" || store === null) {
    throw new TypeError(`The store ${name} is not an object`);
  }
  return store;
}

// A blob that knows its text: object urls of this environment cannot be imported, data urls can
class SourceBlob extends Blob {
  public readonly source: string;

  public constructor(parts: BlobPart[], options?: BlobPropertyBag) {
    super(parts, options);
    this.source = parts.map(String).join("");
  }
}

function dataUrlOf(blob: Blob | MediaSource): string {
  if (!(blob instanceof SourceBlob)) {
    throw new TypeError("Only the blobs of the app code can be turned into an url");
  }
  return `data:text/javascript,${encodeURIComponent(blob.source)}`;
}

// The blob url the loader of the app reads an extension from: the loader imports the transformed code
// As in the browser, but from a data url. The test calls vi.unstubAllGlobals afterwards.
function serveExtensionBlob(source: string): string {
  vi.stubGlobal("fetch", vi.fn<typeof fetch>().mockResolvedValue(new Response(source)));
  vi.stubGlobal("Blob", SourceBlob);
  vi.spyOn(URL, "createObjectURL").mockImplementation(dataUrlOf);
  return "blob:extension";
}

function sharedModuleIds(): string[] {
  const modules: unknown = Reflect.get(globalThis, MODULES_GLOBAL);
  if (typeof modules !== "object" || modules === null) {
    return [];
  }
  return Object.keys(modules);
}

export {
  FAILING_STORE_MODULE,
  NOTES_CONTEXT,
  NOTES_EXTENSION,
  STORE_MODULE,
  createTestHost,
  importExtensionCode,
  serveExtensionBlob,
  sharedModuleIds,
  toExtensionAPI,
  useExtensionStore,
};
