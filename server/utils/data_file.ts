import type { Filename } from "@geode/opengeodeweb-back/schema_types";
import type { GeodeObjectType } from "@geode/opengeodeweb-microservice/data_types";
// Third party imports
import { CHUNK_SIZE_BYTES } from "@ogw_shared/utils/file";
import type { MultiPartData } from "h3";
import back_schemas from "@geode/opengeodeweb-back/opengeodeweb_back_schemas.json";
import { consola } from "consola";
import { fetchRaw } from "@ogw_shared/utils/fetch_raw";
import { fetchSchema } from "@ogw_shared/utils/fetch_schema";
import { getBackBaseUrl } from "@ogw_server/utils/server_config";
import { microservicesAuthHeaders } from "@ogw_server/utils/microservices_token";

// Local imports

interface AllowedFilesResponse {
  data_extensions: string[];
}

// The back selects the geode object types needed to load the whole file: one per content
interface AllowedObjectsResponse {
  objects_to_load: GeodeObjectType[];
}

function isAllowedFilesResponse(value: unknown): value is AllowedFilesResponse {
  return (
    typeof value === "object" &&
    value !== null &&
    "data_extensions" in value &&
    Array.isArray(value.data_extensions) &&
    value.data_extensions.every((extension) => typeof extension === "string")
  );
}

function isAllowedObjectsResponse(value: unknown): value is AllowedObjectsResponse {
  return (
    typeof value === "object" &&
    value !== null &&
    "objects_to_load" in value &&
    Array.isArray(value.objects_to_load) &&
    value.objects_to_load.every((type) => typeof type === "string")
  );
}

async function getAllowedFileExtensions(): Promise<string[]> {
  const backBaseUrl = getBackBaseUrl();
  consola.info(`Fetching allowed file extensions from ${backBaseUrl}`);
  const schema = back_schemas.opengeodeweb_back.allowed_files;
  const response = await fetchSchema({
    schema,
    baseURL: backBaseUrl,
    headers: microservicesAuthHeaders(),
    timeout: undefined,
  });
  if (!isAllowedFilesResponse(response)) {
    throw new Error(`${schema.$id}: unexpected response shape`);
  }
  return response.data_extensions;
}

async function getAllowedGeodeObjectTypes(filename: Filename): Promise<GeodeObjectType[]> {
  const backBaseUrl = getBackBaseUrl();
  const schema = back_schemas.opengeodeweb_back.allowed_objects;
  const params = { filename };
  const response = await fetchSchema({
    schema,
    params,
    baseURL: backBaseUrl,
    headers: microservicesAuthHeaders(),
    timeout: undefined,
  });
  if (!isAllowedObjectsResponse(response)) {
    throw new Error(`${schema.$id}: unexpected response shape`);
  }
  return response.objects_to_load;
}

async function uploadFile(file: MultiPartData): Promise<unknown> {
  const backBaseUrl = getBackBaseUrl();
  const schema = back_schemas.opengeodeweb_back.upload_file;
  const { filename, type, data } = file;
  consola.info(`Received file: ${filename}, type: ${type}, size: ${data.length} bytes`);

  const safeFilename = encodeURIComponent(filename ?? "");
  const method = schema.methods.find((candidate) => candidate !== "OPTIONS");
  const totalChunks = Math.max(1, Math.ceil(data.length / CHUNK_SIZE_BYTES));

  let response: unknown = undefined;
  for (let chunkIndex = 0; chunkIndex < totalChunks; chunkIndex += 1) {
    const start = chunkIndex * CHUNK_SIZE_BYTES;
    const chunk = data.subarray(start, start + CHUNK_SIZE_BYTES);
    const route =
      `${schema.$id}?filename=${safeFilename}` +
      `&chunk_index=${chunkIndex}&total_chunks=${totalChunks}`;
    const params = new Blob([new Uint8Array(chunk)], { type });

    // oxlint-disable-next-line no-await-in-loop
    response = await fetchRaw({
      route,
      method,
      params,
      baseURL: backBaseUrl,
      headers: microservicesAuthHeaders(),
      max_retry: undefined,
      timeout: undefined,
    });
  }

  return response;
}

async function saveViewableFile(
  filename: Filename,
  geode_object_type: GeodeObjectType,
): Promise<unknown> {
  const backBaseUrl = getBackBaseUrl();
  const schema = back_schemas.opengeodeweb_back.save_viewable_file;
  const params = { filename, geode_object_type };
  const response = await fetchSchema({
    schema,
    params,
    baseURL: backBaseUrl,
    expectEvent: true,
    headers: microservicesAuthHeaders(),
    timeout: undefined,
  });
  return response;
}

export { getAllowedFileExtensions, getAllowedGeodeObjectTypes, uploadFile, saveViewableFile };
