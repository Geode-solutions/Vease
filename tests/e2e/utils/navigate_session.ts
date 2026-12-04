// Signed in session of the cloud tests, saved once by the sign-in-cloud setup project (sign_in.setup.ts)
// The tests restore it instead of filling the sign-in form, so that no trace holds the password
// A traced sign-in writes it in the fill arguments, the request body and the DOM snapshots of the trace
// The trace is uploaded with the Playwright report, which anyone can download from this public repo

// Node imports
import fs from "node:fs";
import path from "node:path";

// Third party imports
import type { Page } from "@playwright/test";

// Outside playwright-report (uploaded by CI) and gitignored: it holds the Firebase refresh token
const SESSION_PATH = path.join(import.meta.dirname, "..", ".auth", "cloud.json");

// Firebase keeps the session in the IndexedDB of the app origin: only that origin is kept
async function saveSession(page: Page): Promise<void> {
  const appOrigin = new URL(page.url()).origin;
  const state = await page.context().storageState({ indexedDB: true });
  fs.mkdirSync(path.dirname(SESSION_PATH), { recursive: true });
  fs.writeFileSync(
    SESSION_PATH,
    JSON.stringify({
      cookies: state.cookies,
      origins: state.origins.filter((origin) => origin.origin === appOrigin),
    }),
  );
}

function savedSessionPath(): string {
  if (!fs.existsSync(SESSION_PATH)) {
    throw new Error(
      `No saved session in ${SESSION_PATH}: run the sign-in-cloud setup project first`,
    );
  }
  return SESSION_PATH;
}

export { saveSession, savedSessionPath };
