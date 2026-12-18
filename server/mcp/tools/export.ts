// Node imports
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";

// Third party imports
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { defineMcpTool } from "@nuxtjs/mcp-toolkit/server";
import { z } from "zod";

// Local imports
import { callControllerAction } from "@vease_server/mcp/utils/controller_api";
import { viewerId } from "@vease_server/mcp/utils/controller_schemas";

const ACCEPTED = {
  screenshot: ["viewerId", "filePath", "includeBackground", "overwrite"],
  project: ["filePath", "overwrite"],
} as const;

const MIME_TYPES: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
};

const INPUT_SCHEMA = {
  viewerId: viewerId
    .optional()
    .describe(
      "Viewer to screenshot (vease://viewers), the first viewer when absent; for screenshot",
    ),
  kind: z.enum(["screenshot", "project"]).describe("What to export"),
  filePath: z
    .string()
    .min(1)
    .optional()
    .describe(
      "Absolute path of the file to create: .png/.jpg for a screenshot (optional: omit it to " +
        "only look at the view), .vease for a project (required)",
    ),
  includeBackground: z
    .boolean()
    .optional()
    .describe("Keep the viewer background in a .png screenshot; defaults to true"),
  overwrite: z
    .boolean()
    .optional()
    .describe("Replace filePath if it already exists as a regular file; defaults to false"),
};

type ExportParams = z.infer<z.ZodObject<typeof INPUT_SCHEMA>>;

// A screenshot only meant for the model goes to a JPEG, much smaller than a PNG, deleted once read
function previewPath(): string {
  return path.join(os.tmpdir(), `vease-screenshot-${randomUUID()}.jpg`);
}

async function screenshotResult(filePath: string, kept: boolean): Promise<CallToolResult> {
  try {
    const data = await fs.readFile(filePath);
    const mimeType = MIME_TYPES[path.extname(filePath).toLowerCase()] ?? "image/png";
    return {
      content: [
        { type: "image", data: data.toString("base64"), mimeType },
        {
          type: "text",
          text: kept ? `Exported the screenshot to ${filePath}` : "Screenshot of the Vease viewer",
        },
      ],
    };
  } finally {
    if (!kept) {
      await fs.rm(filePath, { force: true });
    }
  }
}

async function exportFile({
  kind,
  filePath,
  ...params
}: ExportParams): Promise<CallToolResult | string> {
  if (kind === "project" && filePath === undefined) {
    return "Error exporting: a project export needs filePath";
  }
  const target = filePath ?? previewPath();
  const result = await callControllerAction(
    `/api/controller/export/${kind}`,
    { ...params, filePath: target },
    {
      accepted: ACCEPTED[kind],
      context: `to a ${kind} export`,
      errorPrefix: "Error exporting",
    },
  );
  if (!result.ok) {
    return result.message;
  }
  if (kind === "project") {
    return `Exported the project to ${target}`;
  }
  const screenshot = await screenshotResult(target, filePath !== undefined);
  return screenshot;
}

export default defineMcpTool({
  name: "export",
  description:
    "Take a screenshot of the Vease viewer, or save the whole project to a file. Vease must be " +
    "open.\n" +
    "screenshot: returns the image, so you can check the view (framing, colors, visibility) " +
    "and adjust it with set-view and set-style before taking another one. Without filePath the " +
    "image is only returned (as a JPEG); with filePath it is also saved there (.png or .jpg).\n" +
    "project: saves a .vease file, reloadable with load-file; needs filePath.\n" +
    "filePath must be absolute and its directory must exist. An existing file is not " +
    "overwritten unless overwrite is true: otherwise choose another path. includeBackground " +
    "only applies to .png screenshots; .jpg always keeps the background. The screenshot has the " +
    "size of the Vease viewer. With several viewers, a screenshot shows one viewer: the first " +
    "one unless viewerId is given.",
  inputSchema: INPUT_SCHEMA,
  handler: exportFile,
});
