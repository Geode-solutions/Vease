interface DesktopAuthSession {
  dbVersion: number;
  records: unknown[];
  localStorage: [string, string][];
}

const FIREBASE_DB_NAME = "firebaseLocalStorageDb";
const FIREBASE_STORE_NAME = "firebaseLocalStorage";
const FIREBASE_KEY_PATH = "fbase_key";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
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

function writeRecords(objectStore: IDBObjectStore, records: unknown[]): void {
  for (const record of records) {
    objectStore.put(record);
  }
}

function restoreE2ESession(rawSession: unknown): void {
  if (!isDesktopAuthSession(rawSession)) {
    return;
  }
  for (const [key, value] of rawSession.localStorage) {
    globalThis.localStorage.setItem(key, value);
  }
  if (rawSession.records.length === 0) {
    return;
  }
  const openRequest = globalThis.indexedDB.open(FIREBASE_DB_NAME, rawSession.dbVersion);
  let wroteInUpgrade = false;
  openRequest.addEventListener("upgradeneeded", () => {
    wroteInUpgrade = true;
    const database = openRequest.result;
    let objectStore: IDBObjectStore | undefined = undefined;
    if (database.objectStoreNames.contains(FIREBASE_STORE_NAME)) {
      objectStore = openRequest.transaction?.objectStore(FIREBASE_STORE_NAME);
    } else {
      objectStore = database.createObjectStore(FIREBASE_STORE_NAME, { keyPath: FIREBASE_KEY_PATH });
    }
    if (objectStore) {
      writeRecords(objectStore, rawSession.records);
    }
  });
  openRequest.addEventListener("success", () => {
    const database = openRequest.result;
    if (wroteInUpgrade || !database.objectStoreNames.contains(FIREBASE_STORE_NAME)) {
      database.close();
      return;
    }
    const transaction = database.transaction([FIREBASE_STORE_NAME], "readwrite");
    writeRecords(transaction.objectStore(FIREBASE_STORE_NAME), rawSession.records);
    transaction.addEventListener("complete", () => {
      database.close();
    });
  });
}

export { restoreE2ESession };
