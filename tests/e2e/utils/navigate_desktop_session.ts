// Node imports
import fs from "node:fs";
import path from "node:path";

// Third party imports
import type { Page } from "@playwright/test";

// Local imports
import { sessionPath } from "./navigate_session";

interface DesktopAuthSession {
  dbVersion: number;
  records: unknown[];
  localStorage: [string, string][];
}

const FIREBASE_DB_NAME = "firebaseLocalStorageDb";
const FIREBASE_STORE_NAME = "firebaseLocalStorage";
const DEFAULT_DB_VERSION = 1;

function desktopSessionPath(): string {
  return sessionPath("desktop");
}

function hasSavedDesktopSession(): boolean {
  return fs.existsSync(desktopSessionPath());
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
  const targetPath = desktopSessionPath();
  fs.mkdirSync(path.dirname(targetPath), { recursive: true });
  fs.writeFileSync(targetPath, JSON.stringify(session));
}

export { desktopSessionPath, hasSavedDesktopSession, saveDesktopSession };
