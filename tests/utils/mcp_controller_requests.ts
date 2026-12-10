// Node imports
import fs from "node:fs/promises";

// Third party imports
import type { Mock } from "vitest";

// Local imports
import { jsonResponse } from "@vease_tests/unit/server/mcp/tools/controller_fetch";

function hasFilePath(value: unknown): value is { filePath: string } {
  return (
    typeof value === "object" &&
    value !== null &&
    "filePath" in value &&
    typeof value.filePath === "string"
  );
}

// The file path of the export request sent to the controller
function exportedPath(body: unknown): string {
  if (!hasFilePath(body)) {
    throw new Error("The export request has no filePath");
  }
  return body.filePath;
}

// Stands for the controller, which writes the exported file at the requested path
function writesTheExport(fetchMock: Mock<typeof fetch>, content: string): void {
  fetchMock.mockImplementation(async (_url, init) => {
    const filePath = exportedPath(JSON.parse(typeof init?.body === "string" ? init.body : "{}"));
    await fs.writeFile(filePath, content);
    return jsonResponse({ statusCode: 200, response: { filePath } });
  });
}

// The color of a style request body
function sentColor({ body }: { body: unknown }): string {
  if (typeof body === "object" && body !== null && "color" in body) {
    return String(body.color);
  }
  return "";
}

export { exportedPath, sentColor, writesTheExport };
