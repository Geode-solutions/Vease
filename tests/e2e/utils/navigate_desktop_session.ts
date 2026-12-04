// Node imports
import fs from "node:fs";
import path from "node:path";

// Third party imports
import type { ElectronApplication, Page } from "@playwright/test";

// Local imports
import { isRecord, sessionPath } from "./navigate_session";

interface DesktopAuthSession {
  dbVersion: number;
  records: unknown[];
  localStorage: [string, string][];
}

const FIREBASE_DB_NAME = "firebaseLocalStorageDb";
const FIREBASE_STORE_NAME = "firebaseLocalStorage";
const FIREBASE_KEY_PATH = "fbase_key";
const DEFAULT_DB_VERSION = 1;

function hasSavedDesktopSession(): boolean {
  return fs.existsSync(sessionPath("desktop"));
}

function isLocalStorageEntry(value: unknown): value is [string, string] {
  return (
    Array.isArray(value) &&
    value.length === 2 &&
    typeof value[0] === "string" &&
    typeof value[1] === "string"
  );
}

function isDesktopAuthSession(value: unknown): value is DesktopAuthSession {
  return (
    isRecord(value) &&
    "dbVersion" in value &&
    typeof value.dbVersion === "number" &&
    "records" in value &&
    Array.isArray(value.records) &&
    "localStorage" in value &&
    Array.isArray(value.localStorage) &&
    value.localStorage.every((entry) => isLocalStorageEntry(entry))
  );
}

// Electron context().storageState() can miss renderer IndexedDB: read it directly in the page
async function collectDesktopAuthSession(page: Page): Promise<DesktopAuthSession> {
  const session = await page.evaluate(
    async ({ dbName, defaultVersion, storeName }) => {
      // oxlint-disable-next-line unicorn/consistent-function-scoping -- must stay inside page.evaluate
      async function requestToPromise<Result>(request: IDBRequest<Result>): Promise<Result> {
        // oxlint-disable-next-line promise/avoid-new -- wrapping DOM IDBRequest event listeners
        const result = await new Promise<Result>((resolve, reject) => {
          request.addEventListener("success", () => {
            resolve(request.result);
          });
          request.addEventListener("error", () => {
            reject(request.error ?? new Error("IndexedDB request failed"));
          });
        });
        return result;
      }
      const localStorage: [string, string][] = [];
      for (const [key, value] of Object.entries(globalThis.localStorage)) {
        if (key.startsWith("firebase:") && typeof value === "string") {
          localStorage.push([key, value]);
        }
      }
      const dbInfos = await globalThis.indexedDB.databases();
      const target = dbInfos.find((info) => info.name === dbName);
      if (target === undefined) {
        return { dbVersion: defaultVersion, records: [], localStorage };
      }
      const dbVersion = target.version ?? defaultVersion;
      const database = await requestToPromise(globalThis.indexedDB.open(dbName, dbVersion));
      if (!database.objectStoreNames.contains(storeName)) {
        database.close();
        return { dbVersion, records: [], localStorage };
      }
      const transaction = database.transaction([storeName], "readonly");
      const records: unknown[] = await requestToPromise(
        transaction.objectStore(storeName).getAll(),
      );
      database.close();
      return { dbVersion, records, localStorage };
    },
    {
      dbName: FIREBASE_DB_NAME,
      defaultVersion: DEFAULT_DB_VERSION,
      storeName: FIREBASE_STORE_NAME,
    },
  );
  return session;
}

async function saveDesktopSession(page: Page): Promise<void> {
  const session = await collectDesktopAuthSession(page);
  if (session.records.length === 0 && session.localStorage.length === 0) {
    throw new Error("No Firebase auth state found in desktop IndexedDB or localStorage");
  }
  const targetPath = sessionPath("desktop");
  fs.mkdirSync(path.dirname(targetPath), { recursive: true });
  fs.writeFileSync(targetPath, JSON.stringify(session));
}

function readDesktopSession(): DesktopAuthSession {
  const targetPath = sessionPath("desktop");
  if (!fs.existsSync(targetPath)) {
    throw new Error(
      `No saved session in ${targetPath}: run the sign-in-desktop setup project first`,
    );
  }
  const raw: unknown = JSON.parse(fs.readFileSync(targetPath, "utf8"));
  if (!isDesktopAuthSession(raw)) {
    throw new Error(`Invalid saved desktop session in ${targetPath}`);
  }
  return raw;
}

// Runs inside the renderer before Nuxt/VueFire initializes Firebase Auth
function restoreDesktopAuthState(args: {
  dbName: string;
  keyPath: string;
  session: DesktopAuthSession;
  storeName: string;
}): void {
  if (!globalThis.location.origin.startsWith("http")) {
    return;
  }
  const { dbName, keyPath, session, storeName } = args;
  for (const [key, value] of session.localStorage) {
    globalThis.localStorage.setItem(key, value);
  }
  if (session.records.length === 0) {
    return;
  }
  const openRequest = globalThis.indexedDB.open(dbName, session.dbVersion);
  let wroteInUpgrade = false;
  openRequest.addEventListener("upgradeneeded", () => {
    wroteInUpgrade = true;
    const database = openRequest.result;
    let objectStore: IDBObjectStore | undefined = undefined;
    if (database.objectStoreNames.contains(storeName)) {
      objectStore = openRequest.transaction?.objectStore(storeName);
    } else {
      objectStore = database.createObjectStore(storeName, { keyPath });
    }
    if (objectStore) {
      for (const record of session.records) {
        objectStore.put(record);
      }
    }
  });
  openRequest.addEventListener("success", () => {
    const database = openRequest.result;
    if (wroteInUpgrade || !database.objectStoreNames.contains(storeName)) {
      database.close();
      return;
    }
    const transaction = database.transaction([storeName], "readwrite");
    const objectStore = transaction.objectStore(storeName);
    for (const record of session.records) {
      objectStore.put(record);
    }
    transaction.addEventListener("complete", () => {
      database.close();
    });
  });
}

async function seedDesktopSession(electronApp: ElectronApplication): Promise<void> {
  const session = readDesktopSession();
  await electronApp.context().addInitScript(restoreDesktopAuthState, {
    dbName: FIREBASE_DB_NAME,
    keyPath: FIREBASE_KEY_PATH,
    session,
    storeName: FIREBASE_STORE_NAME,
  });
}

export { hasSavedDesktopSession, saveDesktopSession, seedDesktopSession };
