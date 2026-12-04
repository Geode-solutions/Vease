// Signed in session of the e2e tests, saved once by an untraced setup project (sign_in.setup.ts)
// The tests restore it instead of filling the sign-in form, so that no trace holds the password
// A traced sign-in writes it in the fill arguments, the request body and the DOM snapshots of the trace
// The trace is uploaded with the Playwright report, which anyone can download from this public repo

// Node imports
import fs from "node:fs";
import path from "node:path";

// Third party imports
import type { BrowserContextOptions, ElectronApplication, Page } from "@playwright/test";

type SessionMode = "cloud" | "browser" | "desktop";
type ContextStorageState = Exclude<BrowserContextOptions["storageState"], string | undefined>;

interface SavedIndexedDBRecord {
  key?: string | number;
  value?: unknown;
}

interface SavedIndexedDBStore {
  name: string;
  keyPath?: string;
  keyPathArray?: string[];
  autoIncrement?: boolean;
  records?: SavedIndexedDBRecord[];
}

interface SavedIndexedDBDatabase {
  name: string;
  version: number;
  stores: SavedIndexedDBStore[];
}

// Outside playwright-report (uploaded by CI) and gitignored: holds the Firebase refresh token
function sessionPath(mode: SessionMode): string {
  return path.join(import.meta.dirname, "..", ".auth", `${mode}.json`);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isStorageState(value: unknown): value is ContextStorageState {
  return (
    isRecord(value) &&
    "cookies" in value &&
    Array.isArray(value.cookies) &&
    "origins" in value &&
    Array.isArray(value.origins)
  );
}

// Firebase keeps the session in the IndexedDB of the app origin: only that origin is kept
async function saveSession(page: Page, mode: SessionMode = "cloud"): Promise<void> {
  const appOrigin = new URL(page.url()).origin;
  const state = await page.context().storageState({ indexedDB: true });
  const targetPath = sessionPath(mode);
  fs.mkdirSync(path.dirname(targetPath), { recursive: true });
  fs.writeFileSync(
    targetPath,
    JSON.stringify({
      cookies: state.cookies,
      origins: state.origins.filter((origin) => origin.origin === appOrigin),
    }),
  );
}

function savedSessionPath(mode: SessionMode = "cloud"): string {
  const targetPath = sessionPath(mode);
  if (!fs.existsSync(targetPath)) {
    throw new Error(
      `No saved session in ${targetPath}: run the sign-in-${mode} setup project first`,
    );
  }
  return targetPath;
}

function hasSavedSession(mode: SessionMode): boolean {
  return fs.existsSync(sessionPath(mode));
}

function isIndexedDBStore(value: unknown): value is SavedIndexedDBStore {
  return isRecord(value) && "name" in value && typeof value.name === "string";
}

function isIndexedDBDatabase(value: unknown): value is SavedIndexedDBDatabase {
  return (
    isRecord(value) &&
    "name" in value &&
    typeof value.name === "string" &&
    "version" in value &&
    typeof value.version === "number" &&
    "stores" in value &&
    Array.isArray(value.stores) &&
    value.stores.every((store) => isIndexedDBStore(store))
  );
}

function savedDesktopIndexedDB(): SavedIndexedDBDatabase[] {
  const raw: unknown = JSON.parse(fs.readFileSync(savedSessionPath("desktop"), "utf8"));
  if (!isStorageState(raw)) {
    throw new Error(`Invalid saved desktop session in ${sessionPath("desktop")}`);
  }
  const databases: SavedIndexedDBDatabase[] = [];
  for (const origin of raw.origins) {
    if ("indexedDB" in origin && Array.isArray(origin.indexedDB)) {
      for (const database of origin.indexedDB) {
        if (isIndexedDBDatabase(database)) {
          databases.push(database);
        }
      }
    }
  }
  return databases;
}

// Runs inside the renderer before Nuxt/VueFire initializes Firebase Auth
// oxlint-disable-next-line max-lines-per-function
function restoreIndexedDB(databases: SavedIndexedDBDatabase[]): void {
  if (!globalThis.location.origin.startsWith("http")) {
    return;
  }
  // oxlint-disable-next-line unicorn/consistent-function-scoping -- must stay self-contained inside addInitScript's serialized function
  function writeStore(objectStore: IDBObjectStore, store: SavedIndexedDBStore): void {
    const hasInlineKey = Boolean(store.keyPathArray ?? store.keyPath);
    for (const record of store.records ?? []) {
      if ("value" in record) {
        if (hasInlineKey || record.key === undefined) {
          objectStore.put(record.value);
        } else {
          objectStore.put(record.value, record.key);
        }
      }
    }
  }
  for (const dbInfo of databases) {
    const openRequest = globalThis.indexedDB.open(dbInfo.name, dbInfo.version);
    let wroteInUpgrade = false;
    openRequest.addEventListener("upgradeneeded", () => {
      wroteInUpgrade = true;
      const database = openRequest.result;
      for (const store of dbInfo.stores) {
        const keyPath = store.keyPathArray ?? store.keyPath;
        let objectStore: IDBObjectStore | undefined = undefined;
        if (database.objectStoreNames.contains(store.name)) {
          objectStore = openRequest.transaction?.objectStore(store.name);
        } else {
          objectStore = database.createObjectStore(store.name, {
            autoIncrement: store.autoIncrement,
            keyPath,
          });
        }
        if (objectStore) {
          writeStore(objectStore, store);
        }
      }
    });
    openRequest.addEventListener("success", () => {
      const database = openRequest.result;
      if (wroteInUpgrade || database.objectStoreNames.length === 0) {
        database.close();
        return;
      }
      const transaction = database.transaction([...database.objectStoreNames], "readwrite");
      for (const store of dbInfo.stores) {
        if (database.objectStoreNames.contains(store.name)) {
          writeStore(transaction.objectStore(store.name), store);
        }
      }
      transaction.addEventListener("complete", () => {
        database.close();
      });
    });
  }
}

async function seedDesktopSession(electronApp: ElectronApplication): Promise<void> {
  const databases = savedDesktopIndexedDB();
  await electronApp.context().addInitScript(restoreIndexedDB, databases);
}

// Browser mode starts a fresh preview server on a random localhost port per suite: remap the saved IndexedDB origin
function savedBrowserSession(targetOrigin: string): ContextStorageState {
  const raw: unknown = JSON.parse(fs.readFileSync(savedSessionPath("browser"), "utf8"));
  if (!isStorageState(raw)) {
    throw new Error(`Invalid saved browser session in ${sessionPath("browser")}`);
  }
  for (const origin of raw.origins) {
    origin.origin = targetOrigin;
  }
  return raw;
}

export { hasSavedSession, saveSession, savedBrowserSession, savedSessionPath, seedDesktopSession };
export type { SessionMode };
