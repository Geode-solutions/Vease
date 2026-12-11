// Signed in session of the e2e tests, saved once by an untraced setup project (sign_in.setup.ts)
// The tests restore it instead of filling the sign-in form, so that no trace holds the password
// A traced sign-in writes it in the fill arguments, the request body and the DOM snapshots of the trace
// The trace is uploaded with the Playwright report, which anyone can download from this public repo

// Node imports
import fs from "node:fs";
import path from "node:path";

// Third party imports
import type { BrowserContextOptions, Page } from "@playwright/test";

type SessionMode = "cloud" | "browser" | "desktop";
type ContextStorageState = Exclude<BrowserContextOptions["storageState"], string | undefined>;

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

// A browser build only requires the login on CI (see requireLogin in nuxt.config.ts): locally there is no session
function browserNeedsSession(): boolean {
  return Boolean(process.env.CI);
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

// The signed-in session of a browser test, none where the build skips the login
function browserSession(targetOrigin: string): ContextStorageState | undefined {
  if (!browserNeedsSession()) {
    return undefined;
  }
  return savedBrowserSession(targetOrigin);
}

export {
  browserNeedsSession,
  browserSession,
  isRecord,
  saveSession,
  savedSessionPath,
  sessionPath,
};
export type { SessionMode };
