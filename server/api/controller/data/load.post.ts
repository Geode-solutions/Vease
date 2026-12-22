// Third party imports
import { type MultiPartData, createError, readMultipartFormData } from "h3";
import { consola } from "consola";

// Local imports
import type {
  GeodeObjectType,
  ViewerObjectType,
} from "@geode/opengeodeweb-microservice/data_types";
import { LONG_COMMAND_TIMEOUT_MS, dispatchCommand } from "@vease_server/utils/command_bus";
import {
  getAllowedFileExtensions,
  getAllowedGeodeObjectTypes,
  saveViewableFile,
  uploadFile,
} from "@vease_server/utils/data_file";
import { stageDownload, takeDownload } from "@vease_server/utils/file_transfer";
import type { Filename } from "@geode/opengeodeweb-back/schema_types";

import { getFileExtension } from "@ogw_shared/utils/response_handlers/load";

import schemas, {
  type ControllerDataLoadResponse,
  type ControllerDataLoadedItem,
} from "vease/vease_typed_schemas.js";
import { defineRawEventHandler } from "@ogw_server/utils/typed_handler";

const DOWNLOAD_URL = "/api/controller/internal/files/download";
const CONFLICT = 409;
const BAD_GATEWAY = 502;

// Settles once the browser is done with the last project import, even after the import timed out
let runningImport: Promise<undefined> | undefined = undefined;

// A saved object, as the back describes it
interface SavedItem {
  id: string;
  name: string;
  geode_object_type: GeodeObjectType;
  viewer_object_type: ViewerObjectType;
}

interface SavedData {
  data: [SavedItem, ...SavedItem[]];
}

function isSavedItem(item: unknown): item is SavedItem {
  return (
    typeof item === "object" &&
    item !== null &&
    "id" in item &&
    "name" in item &&
    "geode_object_type" in item &&
    "viewer_object_type" in item &&
    typeof item.id === "string" &&
    typeof item.name === "string" &&
    typeof item.geode_object_type === "string" &&
    typeof item.viewer_object_type === "string"
  );
}

// One file may hold several objects: the back returns one item per saved object
function isSavedData(response: unknown): response is SavedData {
  return (
    typeof response === "object" &&
    response !== null &&
    "data" in response &&
    Array.isArray(response.data) &&
    response.data.length > 0 &&
    response.data.every((item) => isSavedItem(item))
  );
}

function savedData(response: unknown): SavedData {
  if (isSavedData(response)) {
    return response;
  }
  throw createError({ statusCode: BAD_GATEWAY, statusMessage: "The back returned no data id" });
}

// The back answers with the whole saved object, geometry and components included.
// A script only needs what identifies the data.
function loadedItem(item: SavedItem): ControllerDataLoadedItem {
  const { id, name, geode_object_type, viewer_object_type } = item;
  return { id, name, geodeObjectType: geode_object_type, viewerObjectType: viewer_object_type };
}

// A file may hold several contents: it is saved once per geode object type, one after the other
async function saveAllTypes(
  filename: Filename,
  geodeObjectTypes: GeodeObjectType[],
): Promise<ControllerDataLoadedItem[]> {
  const data: ControllerDataLoadedItem[] = [];
  for (const geodeObjectType of geodeObjectTypes) {
    consola.info(`Saving file as ${geodeObjectType}...`);
    // oxlint-disable-next-line no-await-in-loop
    const saved = savedData(await saveViewableFile(filename, geodeObjectType));
    data.push(...saved.data.map((item) => loadedItem(item)));
  }
  return data;
}

function trackImport(): () => void {
  const { promise, resolve } = Promise.withResolvers<undefined>();
  runningImport = promise;
  return () => {
    if (runningImport === promise) {
      runningImport = undefined;
    }
    resolve(undefined);
  };
}

// A timed out import keeps running in the browser, and its project replaces the whole session.
// Data loaded meanwhile would be wiped, so every load waits for it.
async function waitForRunningImport(): Promise<void> {
  const running = runningImport;
  if (running === undefined) {
    return;
  }
  const timedOut = Symbol("timed out");
  const { promise: waitLimit, resolve } = Promise.withResolvers<typeof timedOut>();
  const timer = setTimeout(() => {
    resolve(timedOut);
  }, LONG_COMMAND_TIMEOUT_MS);
  try {
    if ((await Promise.race([running, waitLimit])) === timedOut) {
      throw createError({
        statusCode: CONFLICT,
        statusMessage: "Conflict",
        message:
          "Vease is still importing a project, which would replace data loaded now: retry once the import is done",
      });
    }
  } finally {
    clearTimeout(timer);
  }
}

// The browser fetches the project bytes itself: binary content never goes through the command channel
async function importProject(
  filePart: MultiPartData,
  filename: Filename,
): Promise<ControllerDataLoadResponse> {
  const token = stageDownload(filePart.data, filename);
  try {
    await dispatchCommand(
      "import-project",
      { downloadUrl: `${DOWNLOAD_URL}?token=${token}`, filename },
      { timeout: LONG_COMMAND_TIMEOUT_MS, onSettled: trackImport() },
    );
  } catch (error) {
    // A late download after a failed or timed out import must not replace the session anyway
    takeDownload(token);
    throw error;
  }
  return { statusCode: 200, response: { project: filename } };
}

// Multipart file upload: the body is not JSON, so the route cannot go through defineTypedEventHandler
export default defineRawEventHandler(
  schemas.api.controller.data.load,
  async (event): Promise<ControllerDataLoadResponse> => {
    const formData = (await readMultipartFormData(event)) ?? [];
    const filePart = formData.find((part) => part.name === "file");
    if (!filePart) {
      throw createError({ statusCode: 400, statusMessage: "No file field found" });
    }
    const { filename } = filePart;
    if (filename === undefined || filename === "") {
      throw createError({ statusCode: 400, statusMessage: "No filename found" });
    }
    await waitForRunningImport();

    if (getFileExtension(filename).toLowerCase() === "vease") {
      return importProject(filePart, filename);
    }

    const allowedFileExtensions = await getAllowedFileExtensions();
    if (!allowedFileExtensions.includes(getFileExtension(filename))) {
      throw createError({ statusCode: 400, statusMessage: "File type not allowed" });
    }

    await uploadFile(filePart);
    const allowedGeodeObjectTypes = await getAllowedGeodeObjectTypes(filename);
    if (allowedGeodeObjectTypes.length === 0) {
      throw createError({
        statusCode: 400,
        statusMessage: "No allowed geode object type found for file",
      });
    }
    const data = await saveAllTypes(filename, allowedGeodeObjectTypes);
    // The browser imports the saved data on the back event: answer once every object is ready to style
    await Promise.all(
      data.map(async ({ id }) => {
        await dispatchCommand("await-data", { id }, { timeout: LONG_COMMAND_TIMEOUT_MS });
      }),
    );

    return { statusCode: 200, response: { data } };
  },
);
