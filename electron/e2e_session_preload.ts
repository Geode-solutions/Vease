import {
  FIREBASE_DB_NAME,
  FIREBASE_KEY_PATH,
  FIREBASE_STORE_NAME,
  isDesktopAuthSession,
} from "./desktop_auth_session";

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
