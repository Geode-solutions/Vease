// Third party imports
import type { DataId } from "@geode/opengeodeweb-microservice/schema_types";
import type { ExtensionContext } from "@ogw_front/stores/app";
import type { Pinia } from "pinia";
import { dataDb } from "@ogw_internal/database/accessors";
import { useDataStore } from "@ogw_front/stores/data";

// Local imports
import { ITEM, MODELING, OTHER } from "@vease_tests/utils/extension_api_harness";
import { createTestHost, serveExtensionBlob } from "@vease_tests/utils/extension_host_harness";
import { API_VERSION } from "@vease/utils/extension_api/contract";
import { useExtensionsStore } from "@vease/stores/extensions";

// What an extension finds in its own store and in its own table
interface Held {
  state: string[];
  rows: string[];
}

// An extension whose store and table have the names Vease gives to its own, filled with the id of the extension
function dataExtension(id: string): string {
  return `
import { defineStore } from "pinia";
const id = ${JSON.stringify(id)};
export const metadata = { id, apiVersion: ${JSON.stringify(API_VERSION)} };
const useData = defineStore("data", { state: () => ({ owners: [] }) });
let table;
export async function install(api) {
  await api.database.addTables({ data: "data_id" });
  table = api.database.table("data");
  useData().owners.push(id);
  await table.put({ data_id: id });
}
export async function held() {
  return { state: [...useData().owners], rows: await table.toCollection().primaryKeys() };
}
`;
}

function isHeld(value: unknown): value is Held {
  return typeof value === "object" && value !== null && "state" in value && "rows" in value;
}

// Loads the extension as the app does, and gives a way to ask it what it holds
async function loadDataExtension(
  appStore: ReturnType<typeof useExtensionsStore>,
  context: ExtensionContext,
): Promise<() => Promise<Held>> {
  const extensionModule = await appStore.loadExtension(
    serveExtensionBlob(dataExtension(context.id)),
    context,
  );
  const read: unknown = Reflect.get(extensionModule, "held");
  if (typeof read !== "function") {
    throw new TypeError("The extension exports no way to read what it holds");
  }
  return async () => {
    const held: unknown = await Reflect.apply(read, undefined, []);
    if (!isHeld(held)) {
      throw new TypeError("The extension gave something else than what it holds");
    }
    return held;
  };
}

interface TwoExtensions {
  appStore: ReturnType<typeof useExtensionsStore>;
  hostPinia: Pinia;
  modelingHeld: () => Promise<Held>;
  otherHeld: () => Promise<Held>;
}

// Vease holds one data, then loads two extensions
async function loadTwoDataExtensions(): Promise<TwoExtensions> {
  const { host, hostPinia } = createTestHost();
  const appStore = useExtensionsStore();
  appStore.setExtensionHost(host);
  await useDataStore().clear();
  await useDataStore().addItem(ITEM);
  const modelingHeld = await loadDataExtension(appStore, MODELING);
  const otherHeld = await loadDataExtension(appStore, OTHER);
  return { appStore, hostPinia, modelingHeld, otherHeld };
}

// The keys of the rows of the data table of Vease
async function veaseRows(): Promise<DataId[]> {
  const rows = await dataDb().toCollection().primaryKeys();
  return rows;
}

export { loadTwoDataExtensions, veaseRows };
