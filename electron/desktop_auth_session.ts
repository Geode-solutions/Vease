// The Firebase auth state of a signed in desktop window, as the e2e setup saves it
// (tests/e2e/utils/navigate_desktop_session.ts) and the preload restores it (e2e_session_preload.ts)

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

export { FIREBASE_DB_NAME, FIREBASE_KEY_PATH, FIREBASE_STORE_NAME, isDesktopAuthSession, isRecord };
export type { DesktopAuthSession };
