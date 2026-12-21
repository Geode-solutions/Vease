// Third party imports
import { MICROSERVICES_TOKEN_ENV } from "@geode/opengeodeweb-front/server/utils/microservices_token.js";
import { consola } from "consola";

let warned = false;

// In development, the dev server is a process of its own: without a token in the environment, its
// Nitro generates another one than this process, and the cleanup sent on quit is refused
function warnUnsharedDevToken(): void {
  const token = process.env[MICROSERVICES_TOKEN_ENV];
  if (warned || (token !== undefined && token !== "")) {
    return;
  }
  warned = true;
  consola.warn(
    `[Electron] ${MICROSERVICES_TOKEN_ENV} is not set: the dev server's Nitro has its own token, so quitting cannot stop the microservices it started (their cleanup gets 401). Set ${MICROSERVICES_TOKEN_ENV} to share one token.`,
  );
}

export { warnUnsharedDevToken };
