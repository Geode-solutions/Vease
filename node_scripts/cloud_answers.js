import { describeResponse } from "./cloud_link.js";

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

export { describeLoaded, readField, readString };
