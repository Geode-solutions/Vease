// Node imports
import type { Stats } from "node:fs";
import fs from "node:fs/promises";
import path from "node:path";

// Third party imports
import { createError } from "h3";

// Local imports
import { LONG_COMMAND_TIMEOUT_MS, dispatchCommand } from "@vease_server/utils/command_bus";
import { cancelUpload, expectUpload } from "@vease_server/utils/file_transfer";

const BAD_REQUEST = 400;
const UPLOAD_URL = "/api/controller/internal/files/upload";

// What an export route exports: the browser command that builds the file, and its accepted formats
interface ExportKind {
  command: string;
  // What is exported, as said in the errors
  label: string;
  formats: string[];
  expected: string;
}

function badRequest(message: string): Error {
  return createError({ statusCode: BAD_REQUEST, statusMessage: "Bad Request", message });
}

function exportFormat({ label, formats, expected }: ExportKind, filePath: string): string {
  const format = path.extname(filePath).slice(1).toLowerCase();
  if (!formats.includes(format)) {
    throw badRequest(`A ${label} must be exported to a ${expected} file`);
  }
  return format;
}

async function isDirectory(directory: string): Promise<boolean> {
  try {
    const stats = await fs.stat(directory);
    return stats.isDirectory();
  } catch {
    return false;
  }
}

// The lstat of filePath, undefined when nothing is there (not even a dangling symlink)
async function targetStats(filePath: string): Promise<Stats | undefined> {
  try {
    return await fs.lstat(filePath);
  } catch {
    return undefined;
  }
}

async function checkTarget(filePath: string, overwrite: boolean): Promise<void> {
  if (!path.isAbsolute(filePath)) {
    throw badRequest(`${filePath} is not an absolute path`);
  }
  const directory = path.dirname(filePath);
  if (!(await isDirectory(directory))) {
    throw badRequest(`The directory ${directory} does not exist`);
  }
  const stats = await targetStats(filePath);
  if (stats === undefined) {
    return;
  }
  if (!overwrite) {
    throw badRequest(`${filePath} already exists; choose another path`);
  }
  if (!stats.isFile()) {
    throw badRequest(`${filePath} is not a regular file; cannot overwrite it`);
  }
}

// The browser builds the file and uploads it back to the server, which writes it at filePath
// The overwrite option stays apart from params, which are dispatched to the browser as they are
async function exportToFile(
  filePath: string,
  kind: ExportKind,
  params: Record<string, unknown>,
  { overwrite = false }: { overwrite?: boolean } = {},
): Promise<void> {
  const format = exportFormat(kind, filePath);
  await checkTarget(filePath, overwrite);
  const token = expectUpload(filePath, { overwrite });
  try {
    await dispatchCommand(
      kind.command,
      { ...params, format, uploadUrl: `${UPLOAD_URL}?token=${token}` },
      { timeout: LONG_COMMAND_TIMEOUT_MS },
    );
  } catch (error) {
    // A late upload after a failed or timed out export must not create the file anyway
    cancelUpload(token);
    throw error;
  }
}

export { exportToFile };
export type { ExportKind };
