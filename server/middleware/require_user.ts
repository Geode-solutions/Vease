// Third party imports
import { type H3Event, defineEventHandler, getRequestHeader, setResponseStatus } from "h3";
import { createRemoteJWKSet, errors, jwtVerify } from "jose";
import { consola } from "consola";

// Local imports
import type { ErrorResponse } from "@geode/opengeodeweb-back/opengeodeweb_back_typed_schemas.js";
import { FIREBASE_PROJECT_ID } from "#shared/firebase";
import schemas from "@geode/opengeodeweb-front/opengeodeweb_front_typed_schemas.js";

const UNAUTHORIZED = 401;
const SERVICE_UNAVAILABLE = 503;
const BEARER_PREFIX = "Bearer ";

const FIREBASE_KEYS_URL = new URL(
  "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com",
);
const FIREBASE_ISSUER = `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`;

// Google's public keys are fetched on the first check, then cached for an hour.
// A token signed with a key not in the cache fetches them again, at most every 30 s.
const KEYS_CACHE_MAX_AGE = 3_600_000;
const firebaseKeys = createRemoteJWKSet(FIREBASE_KEYS_URL, { cacheMaxAge: KEYS_CACHE_MAX_AGE });

// The routes that spawn processes on the user's machine: the app server, the viewer and the extensions.
// Kill is left out, the desktop app calls it without a token when it shuts down.
const GUARDED_ROUTES = new Set(
  [
    schemas.api.local.app.run_back,
    schemas.api.local.app.run_viewer,
    schemas.api.local.extensions.run,
  ].map((schema) => `/${schema.$id}`),
);

// The path the router matches: without the query and the trailing slashes
function routePath(event: H3Event): string {
  const [path = ""] = event.path.split("?");
  return path.replace(/\/+$/u, "");
}

function bearerToken(event: H3Event): string | undefined {
  const header = getRequestHeader(event, "authorization");
  if (header === undefined || !header.startsWith(BEARER_PREFIX)) {
    return undefined;
  }
  const token = header.slice(BEARER_PREFIX.length).trim();
  return token === "" ? undefined : token;
}

// Google's keys could not be downloaded: nothing is known about the token
class KeysUnavailableError extends Error {
  public override name = "KeysUnavailableError";
}

// The key of a token. Its only failures that are about the token are those of a key Google does not have.
async function firebaseKey(
  ...tokenParts: Parameters<typeof firebaseKeys>
): ReturnType<typeof firebaseKeys> {
  try {
    return await firebaseKeys(...tokenParts);
  } catch (error) {
    if (
      error instanceof errors.JWKSNoMatchingKey ||
      error instanceof errors.JWKSMultipleMatchingKeys
    ) {
      throw error;
    }
    throw new KeysUnavailableError("Google's signing keys are unavailable", { cause: error });
  }
}

// The first download can time out while the app starts: a second one is often enough
async function firebaseKeyWithRetry(
  ...tokenParts: Parameters<typeof firebaseKeys>
): ReturnType<typeof firebaseKeys> {
  try {
    return await firebaseKey(...tokenParts);
  } catch (error) {
    if (!(error instanceof KeysUnavailableError)) {
      throw error;
    }
    consola.warn("[require_user] Trying again to download Google's signing keys:", error);
    const key = await firebaseKey(...tokenParts);
    return key;
  }
}

// A Firebase ID token signed by Google for this project, not expired, of a user whose email is verified.
// Throws a KeysUnavailableError when it cannot be checked.
async function isVerifiedUserToken(token: string): Promise<boolean> {
  try {
    const { payload } = await jwtVerify(token, firebaseKeyWithRetry, {
      issuer: FIREBASE_ISSUER,
      audience: FIREBASE_PROJECT_ID,
      algorithms: ["RS256"],
    });
    return payload.email_verified === true;
  } catch (error) {
    if (error instanceof KeysUnavailableError) {
      throw error;
    }
    consola.warn("[require_user] Rejected token:", error);
    return false;
  }
}

function unauthorized(event: H3Event, description: string): ErrorResponse {
  setResponseStatus(event, UNAUTHORIZED, "Unauthorized");
  return { code: UNAUTHORIZED, name: "Unauthorized", description };
}

function loginNotChecked(event: H3Event): ErrorResponse {
  setResponseStatus(event, SERVICE_UNAVAILABLE, "Service Unavailable");
  return {
    code: SERVICE_UNAVAILABLE,
    name: "Service Unavailable",
    description:
      "Your login could not be checked because of a network problem. Check your internet connection, then try again",
  };
}

// Same body as the typed routes' errors, so the client reads it the same way
export default defineEventHandler(async (event): Promise<ErrorResponse | undefined> => {
  if (!useAppConfig().vease.requireLogin || !GUARDED_ROUTES.has(routePath(event))) {
    return undefined;
  }
  const token = bearerToken(event);
  if (token === undefined) {
    return unauthorized(event, "Missing user token");
  }
  try {
    if (await isVerifiedUserToken(token)) {
      return undefined;
    }
  } catch (error) {
    consola.warn("[require_user] Token not checked:", error);
    return loginNotChecked(event);
  }
  return unauthorized(event, "Invalid or expired user token, or unverified email");
});
