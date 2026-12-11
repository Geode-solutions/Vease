// Node imports
import fs from "node:fs";
import path from "node:path";

// Third party imports
import { consola } from "consola";
import { safeStorage } from "electron";

// Local imports
import { userDataPath } from "./desktop_user_data";

const credentialsFilePath = path.join(userDataPath, "credentials.dat");
const EMAIL_ENV = "VEASE_EMAIL";
const PASSWORD_ENV = "VEASE_PASSWORD";

interface CredentialsPayload {
  email: string;
  password: string;
}

interface OperationResult {
  success: boolean;
  error?: string;
}

interface CredentialsResult extends OperationResult {
  credentials?: CredentialsPayload;
}

// The credentials $VEASE_EMAIL and $VEASE_PASSWORD gave, kept in this process's memory only
let envCredentials: CredentialsPayload | undefined = undefined;

function errorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }
  return String(error);
}

function isCredentialsPayload(value: unknown): value is CredentialsPayload {
  return (
    typeof value === "object" &&
    value !== null &&
    "email" in value &&
    "password" in value &&
    typeof value.email === "string" &&
    typeof value.password === "string"
  );
}

function isSet(value: string | undefined): value is string {
  return value !== undefined && value !== "";
}

// Moves $VEASE_EMAIL and $VEASE_PASSWORD from env into memory: the processes started next (Nitro,
// The microservices, the extensions) must not inherit them. Call it before starting any of them.
function takeEnvCredentials(env: NodeJS.ProcessEnv = process.env): void {
  const { [EMAIL_ENV]: email, [PASSWORD_ENV]: password } = env;
  Reflect.deleteProperty(env, EMAIL_ENV);
  Reflect.deleteProperty(env, PASSWORD_ENV);
  if (isSet(email) && isSet(password)) {
    envCredentials = { email, password };
    consola.info(`[Electron] Logging in with $${EMAIL_ENV} and $${PASSWORD_ENV}`);
  } else {
    envCredentials = undefined;
  }
}

function saveCredentials(email: string, password: string): OperationResult {
  if (!safeStorage.isEncryptionAvailable()) {
    consola.error("[Electron] Encryption is not available on this system");
    return { success: false, error: "Encryption not available" };
  }

  try {
    const payload = JSON.stringify({ email, password });
    const encrypted = safeStorage.encryptString(payload);
    fs.writeFileSync(credentialsFilePath, encrypted);
    return { success: true };
  } catch (error) {
    consola.error("[Electron] Failed to save credentials", error);
    return { success: false, error: errorMessage(error) };
  }
}

// The credentials of the environment come first, then the saved ones
function getCredentials(): CredentialsResult {
  if (envCredentials) {
    return { success: true, credentials: envCredentials };
  }
  if (!fs.existsSync(credentialsFilePath)) {
    return { success: true, credentials: undefined };
  }
  try {
    const encrypted = fs.readFileSync(credentialsFilePath);
    const payload = safeStorage.decryptString(encrypted);
    const parsed: unknown = JSON.parse(payload);
    if (!isCredentialsPayload(parsed)) {
      return { success: false, error: "Stored credentials are corrupted" };
    }
    return { success: true, credentials: parsed };
  } catch (error) {
    consola.error("[Electron] Failed to read credentials", error);
    return { success: false, error: errorMessage(error) };
  }
}

function deleteSavedCredentials(): OperationResult {
  try {
    if (fs.existsSync(credentialsFilePath)) {
      fs.unlinkSync(credentialsFilePath);
    }
    return { success: true };
  } catch (error) {
    consola.error("[Electron] Failed to delete credentials", error);
    return { success: false, error: errorMessage(error) };
  }
}

// Forgets the credentials of the environment too: a logout must last
function deleteCredentials(): OperationResult {
  envCredentials = undefined;
  return deleteSavedCredentials();
}

// Drops the credentials getCredentials() gave and Firebase refused: those of the environment when
// There are some, so that the saved ones are tried next, else the saved ones
function rejectCredentials(): OperationResult {
  if (envCredentials) {
    envCredentials = undefined;
    consola.warn(`[Electron] The credentials of $${EMAIL_ENV} and $${PASSWORD_ENV} were refused`);
    return { success: true };
  }
  return deleteSavedCredentials();
}

export {
  saveCredentials,
  getCredentials,
  deleteCredentials,
  rejectCredentials,
  takeEnvCredentials,
};
