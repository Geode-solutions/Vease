// The project files, sent to and read from the storage through signed URLs: these carry their own
// Permission, so no token goes with them. A signed URL is never put in an error or a log

const BYTES_PER_MEBIBYTE = 1_048_576;
const HTTP_NOT_FOUND = 404;
const UPLOAD_FAILED = "The project could not be uploaded";
const DOWNLOAD_FAILED = "The project could not be downloaded";

async function storageFetch(
  url: string,
  failure: string,
  options?: RequestInit,
): Promise<Response> {
  try {
    return await fetch(url, options);
  } catch {
    // Without the cause, which can name the URL
    // oxlint-disable-next-line preserve-caught-error
    throw new Error(failure);
  }
}

// The limit is the one of the API: the storage would refuse a larger file without saying why
function checkProjectSize(blob: Blob, contentLengthRange: string): void {
  const maxBytes = Number(contentLengthRange.split(",").at(-1));
  if (blob.size > maxBytes) {
    throw new Error(`This project is larger than ${maxBytes / BYTES_PER_MEBIBYTE} MB`);
  }
}

async function uploadProjectFile(
  url: string,
  blob: Blob,
  contentLengthRange: string,
): Promise<void> {
  checkProjectSize(blob, contentLengthRange);
  const headers = { "x-goog-content-length-range": contentLengthRange };
  const response = await storageFetch(url, UPLOAD_FAILED, { method: "PUT", headers, body: blob });
  if (!response.ok) {
    throw new Error(UPLOAD_FAILED);
  }
}

// Undefined when the storage no longer has the file
async function downloadProjectFile(url: string): Promise<Blob | undefined> {
  const response = await storageFetch(url, DOWNLOAD_FAILED);
  if (response.status === HTTP_NOT_FOUND) {
    return undefined;
  }
  if (!response.ok) {
    throw new Error(DOWNLOAD_FAILED);
  }
  try {
    return await response.blob();
  } catch {
    // oxlint-disable-next-line preserve-caught-error
    throw new Error(DOWNLOAD_FAILED);
  }
}

export { DOWNLOAD_FAILED, downloadProjectFile, uploadProjectFile };
