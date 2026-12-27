/**
 * Starts a cloud Vease instance, opens it in the browser and loads a local
 * data file into it through the Vease controller.
 * Usage: npm run cloud:load -- <path/to/file>
 * Credentials: GEODE_USER_EMAIL and GEODE_USER_PASSWORD environment variables.
 */

import { openAsBlob, statSync } from "node:fs";
import { consola } from "consola";
import { parseArgs } from "node:util";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { spawn } from "node:child_process";

import { cloudLoadUrl, describeResponse } from "./cloud_link.js";

/**
 * @typedef {{ filePath: string, email: string, password: string }} CliOptions
 * @typedef {{ host: string, token: string }} RunningInstance
 */

const CLOUD_API_URL = "https://europe-west9-project-98b129be-91e9-491b-8ce.cloudfunctions.net/api";
const FRONT_URL = "https://vease.geode-solutions.com";
const PROJECT = "vease";
const BRANCH = "master";
/** @type {Map<string, string>} */
const BROWSER_OPENERS = new Map([
  ["darwin", "open"],
  ["win32", "explorer"],
]);
const DEFAULT_BROWSER_OPENER = "xdg-open";
const USAGE = "Usage: npm run cloud:load -- <path/to/file>";

const MILLISECONDS_IN_SECOND = 1000;
const SECONDS_IN_MINUTE = 60;
const MILLISECONDS_IN_MINUTE = SECONDS_IN_MINUTE * MILLISECONDS_IN_SECOND;
const RUN_TIMEOUT_MINUTES = 5;
const READY_TIMEOUT_MINUTES = 2;
const HTTP_UNAUTHORIZED = 401;
const READY_POLL_INTERVAL_MS = MILLISECONDS_IN_SECOND;

class HttpError extends Error {
  /**
   * @param {string} message
   * @param {number} status
   */
  constructor(message, status) {
    super(message);
    this.name = "HttpError";
    this.status = status;
  }
}

/**
 * @param {unknown} error
 * @returns {string}
 */
function errorMessage(error) {
  if (error instanceof Error) {
    return error.message;
  }
  return String(error);
}

/**
 * @param {unknown} error
 * @returns {string}
 */
function failureReason(error) {
  if (error instanceof Error && error.cause instanceof Error) {
    return error.cause.message;
  }
  return errorMessage(error);
}

/**
 * @param {string} filePath
 * @returns {boolean}
 */
function isFile(filePath) {
  try {
    return statSync(filePath).isFile();
  } catch {
    return false;
  }
}

/**
 * @param {string[]} argv
 * @returns {CliOptions}
 */
function parseCli(argv) {
  const { positionals } = parseArgs({ args: argv, allowPositionals: true });
  if (positionals.length !== 1) {
    throw new Error(USAGE);
  }
  const [filePath] = positionals;
  if (!isFile(filePath)) {
    throw new Error(`File not found: ${filePath}`);
  }
  const { GEODE_USER_EMAIL: email, GEODE_USER_PASSWORD: password } = process.env;
  if (email === undefined || email === "" || password === undefined || password === "") {
    throw new Error("Set the GEODE_USER_EMAIL and GEODE_USER_PASSWORD environment variables");
  }
  return { filePath, email, password };
}

/**
 * Fetches a JSON response, turning network errors and non-2xx statuses into
 * errors that name the workflow step.
 * @param {string} step
 * @param {string} url
 * @param {RequestInit} [init]
 * @returns {Promise<unknown>}
 */
async function requestJson(step, url, init) {
  /** @type {Response} */
  let response = undefined;
  try {
    response = await fetch(url, init);
  } catch (error) {
    const reason = failureReason(error);
    throw new Error(`${step}: request to ${url} failed (${reason})`, { cause: error });
  }
  const body = await response.text();
  if (!response.ok) {
    throw new HttpError(`${step}: HTTP ${response.status} ${body}`, response.status);
  }
  return JSON.parse(body);
}

/**
 * Reads a field of a JSON response, failing with the step name when it is missing.
 * @param {string} step
 * @param {unknown} json
 * @param {string} key
 * @returns {unknown}
 */
function readField(step, json, key) {
  /** @type {[string, unknown][]} */
  let entries = [];
  if (typeof json === "object" && json !== null) {
    entries = Object.entries(json);
  }
  const fields = new Map(entries);
  const value = fields.get(key);
  if (value === undefined) {
    throw new Error(`${step}: no "${key}" in response ${describeResponse(json)}`);
  }
  return value;
}

/**
 * @param {string} step
 * @param {unknown} json
 * @param {string} key
 * @returns {string}
 */
function readString(step, json, key) {
  const value = readField(step, json, key);
  if (typeof value !== "string") {
    throw new TypeError(`${step}: "${key}" is not a string in response ${describeResponse(json)}`);
  }
  return value;
}

/**
 * @param {string} email
 * @param {string} password
 * @returns {Promise<string>}
 */
async function login(email, password) {
  const step = "Login";
  const json = await requestJson(step, `${CLOUD_API_URL}/cloud_api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  return readString(step, json, "idToken");
}

/**
 * Blocks until Cloud Run reports the instance ready.
 * @param {string} idToken
 * @returns {Promise<RunningInstance>} The instance's bare host and microservices token.
 */
async function runInstance(idToken) {
  const step = "Run";
  const json = await requestJson(step, `${CLOUD_API_URL}/cloud_api/cloud/run`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${idToken}` },
    body: JSON.stringify({ project: PROJECT, branch: BRANCH }),
    signal: AbortSignal.timeout(RUN_TIMEOUT_MINUTES * MILLISECONDS_IN_MINUTE),
  });
  const token = readString(step, json, "token");
  return { host: readString(step, json, "url"), token };
}

/**
 * @param {string} url
 */
function openBrowser(url) {
  const opener = BROWSER_OPENERS.get(process.platform) ?? DEFAULT_BROWSER_OPENER;
  const child = spawn(opener, [url], { detached: true, stdio: "ignore" });
  child.on("error", () => {
    consola.warn(`Could not open the browser, open ${url} manually`);
  });
  child.unref();
}

/**
 * @param {string} token The instance's microservices token.
 * @returns {Record<string, string>}
 */
function instanceHeaders(token) {
  return { Authorization: `Bearer ${token}` };
}

/**
 * A refused token fails at once: waiting would not make it right.
 * @param {string} appUrl
 * @param {string} token
 * @returns {Promise<boolean>}
 */
async function isAppReady(appUrl, token) {
  const step = "Wait for app ready";
  try {
    const json = await requestJson(step, `${appUrl}/api/microservice/app/get_is_app_ready`, {
      headers: instanceHeaders(token),
    });
    return readField(step, json, "isReady") === true;
  } catch (error) {
    if (error instanceof HttpError && error.status === HTTP_UNAUTHORIZED) {
      throw error;
    }
    consola.debug(errorMessage(error));
    return false;
  }
}

/**
 * The browser marks the app ready once its back and viewer are connected.
 * @param {string} appUrl
 * @param {string} token
 * @param {number} deadline
 * @returns {Promise<void>}
 */
async function waitForAppReady(appUrl, token, deadline) {
  if (await isAppReady(appUrl, token)) {
    return;
  }
  if (Date.now() > deadline) {
    throw new Error(`Wait for app ready: timed out after ${READY_TIMEOUT_MINUTES} min`);
  }
  await sleep(READY_POLL_INTERVAL_MS);
  await waitForAppReady(appUrl, token, deadline);
}

/**
 * What was loaded, one line per object: a file may hold several, and a .vease project replaces the session.
 * @param {string} step
 * @param {unknown} response
 * @returns {string[]}
 */
function describeLoaded(step, response) {
  if (typeof response === "object" && response !== null && "project" in response) {
    return [`Loaded the project ${readString(step, response, "project")}`];
  }
  const loaded = readField(step, response, "data");
  if (!Array.isArray(loaded)) {
    throw new TypeError(`${step}: "data" is not a list in response ${describeResponse(response)}`);
  }
  return loaded.map((data) => {
    const id = readString(step, data, "id");
    const type = readString(step, data, "geodeObjectType");
    return `Loaded ${readString(step, data, "name")} (id: ${id}, type: ${type})`;
  });
}

/**
 * @param {string} appUrl
 * @param {string} token
 * @param {string} filePath
 * @returns {Promise<string[]>} What was loaded, one line per object.
 */
async function loadData(appUrl, token, filePath) {
  const step = "Load data";
  const form = new FormData();
  form.append("file", await openAsBlob(filePath), path.basename(filePath));
  const json = await requestJson(step, `${appUrl}/api/controller/data/load`, {
    method: "POST",
    headers: instanceHeaders(token),
    body: form,
  });
  return describeLoaded(step, readField(step, json, "response"));
}

async function main() {
  const { filePath, email, password } = parseCli(process.argv.slice(2));

  consola.start("Logging in");
  const idToken = await login(email, password);

  consola.start("Starting a cloud instance (this can take a few minutes)");
  const { host, token } = await runInstance(idToken);
  consola.success(`Instance ready: ${host}`);

  // The token stays out of the logs
  consola.info(`Opening ${FRONT_URL}/?cloud_url=${host}`);
  openBrowser(cloudLoadUrl(FRONT_URL, host, token));

  consola.start("Waiting for the browser to connect");
  const appUrl = `https://${host}/server`;
  await waitForAppReady(appUrl, token, Date.now() + READY_TIMEOUT_MINUTES * MILLISECONDS_IN_MINUTE);

  consola.start(`Loading ${filePath}`);
  const loaded = await loadData(appUrl, token, filePath);
  for (const line of loaded) {
    consola.success(line);
  }

  consola.box(`Vease is running on ${host}\nClose the browser tab to let the instance shut down.`);
}

try {
  // oxlint-disable-next-line node/no-top-level-await -- CLI entry point, never loaded with require()
  await main();
} catch (error) {
  consola.error(errorMessage(error));
  process.exitCode = 1;
}
