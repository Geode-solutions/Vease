// The signed in session of the cloud tests: the sign-in setup project (sign_in.setup.ts) signs in once, untraced,
// And saves it; the tests restore it instead of filling the form. A traced sign-in would write the password in the
// Trace (fill arguments, request body, DOM snapshots) uploaded with the Playwright report.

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
