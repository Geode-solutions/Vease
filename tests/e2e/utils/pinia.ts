// Third party imports
import type { JSHandle, Page } from "@playwright/test";

// Vue gives the root element its app, in production builds too
const NUXT_PATH = ["__vue_app__", "config", "globalProperties", "$nuxt"];
const PINIA_PATH = ["__vue_app__", "config", "globalProperties", "$pinia"];

interface Found {
  // The own keys of what the path leads to, when it is an object
  keys: string[];
  // What the path leads to, when it is a string
  text: string | undefined;
}

// Follows the path from the root element of the app, in the page: the Pinia itself cannot leave it.
// A key of a Map is read as an entry of the Map, and so is the id of a store in the stores of Pinia.
async function handleInPage(window: Page, path: string[]): Promise<JSHandle<unknown>> {
  const handle = await window.evaluateHandle((keys) => {
    let current: unknown = document.querySelector("#__nuxt");
    for (const key of keys) {
      if (typeof current !== "object" || current === null) {
        return undefined;
      }
      if (current instanceof Map) {
        current = current.get(key);
      } else {
        current = Reflect.get(current, key);
      }
    }
    return current;
  }, path);
  return handle;
}

async function findInPage(window: Page, path: string[]): Promise<Found | undefined> {
  const handle = await handleInPage(window, path);
  const found = await handle.evaluate((current) => {
    if (typeof current === "string") {
      return { keys: [], text: current };
    }
    if (typeof current === "object" && current !== null) {
      return { keys: Object.keys(current), text: undefined };
    }
    return undefined;
  });
  return found;
}

// The ids of the stores of the app, in its Pinia
async function hostStoreIds(window: Page): Promise<string[]> {
  const found = await findInPage(window, [...PINIA_PATH, "state", "value"]);
  if (found === undefined) {
    throw new Error("The Pinia of the app is not found on the page: is the app mounted?");
  }
  return found.keys;
}

// The url of the app server, as the app store computes it: a computed is not in the state of Pinia,
// So the store is read in the stores of Pinia
async function appStoreBaseUrl(window: Page): Promise<string> {
  const found = await findInPage(window, [...PINIA_PATH, "_s", "app", "base_url"]);
  if (found?.text === undefined) {
    throw new Error("The base_url of the app store is not found in the Pinia of the app");
  }
  return found.text;
}

// The url of the Cloud-API the app calls, as the api store holds it
async function apiStoreBaseUrl(window: Page): Promise<string> {
  const found = await findInPage(window, [...PINIA_PATH, "_s", "api", "base_url"]);
  if (found?.text === undefined) {
    throw new Error("The base_url of the api store is not found in the Pinia of the app");
  }
  return found.text;
}

// A store of the app, to read or change it in the page
async function storeInPage<Store>(window: Page, id: string): Promise<JSHandle<Store>> {
  const store = await handleInPage(window, [...PINIA_PATH, "_s", id]);
  // oxlint-disable-next-line no-unsafe-type-assertion -- the caller says what it uses of its store
  return store as JSHandle<Store>;
}

// The texts of the app, in the language of the interface
async function translateInPage(window: Page, keys: string[]): Promise<string[]> {
  const i18n = await handleInPage(window, [...NUXT_PATH, "$i18n"]);
  // oxlint-disable-next-line no-unsafe-type-assertion -- the i18n of Nuxt
  const messages = i18n as JSHandle<Record<"t", (key: string) => string>>;
  const texts = await messages.evaluate((inPage, all) => all.map((key) => inPage.t(key)), keys);
  return texts;
}

export { apiStoreBaseUrl, appStoreBaseUrl, hostStoreIds, storeInPage, translateInPage };
