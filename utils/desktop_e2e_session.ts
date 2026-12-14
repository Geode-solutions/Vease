// Node imports
import fs from "node:fs";

// Third party imports
import { consola } from "consola";

let envE2ESession: unknown = undefined;

// Consumes VEASE_E2E_SESSION_FILE before Nitro or microservices spawn so no child inherits it
function takeEnvE2ESession(): void {
  const sessionFile = process.env.VEASE_E2E_SESSION_FILE;
  delete process.env.VEASE_E2E_SESSION_FILE;
  if (sessionFile === undefined || sessionFile === "") {
    return;
  }
  try {
    envE2ESession = JSON.parse(fs.readFileSync(sessionFile, "utf8")) as unknown;
  } catch (error) {
    consola.warn("[Electron] Failed to read E2E session file", error);
  }
}

function consumeE2ESession(): unknown {
  const session = envE2ESession;
  envE2ESession = undefined;
  return session;
}

export { consumeE2ESession, takeEnvE2ESession };
