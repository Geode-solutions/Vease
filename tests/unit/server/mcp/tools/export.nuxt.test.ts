// Node imports
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

// Third party imports
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import {
  controllerUrl,
  jsonResponse,
  sentRequest,
  stubControllerFetch,
} from "@vease_tests/unit/server/mcp/tools/controller_fetch";
import { exportedPath, writesTheExport } from "@vease_tests/utils/mcp_controller_requests";
import { fakeMcpRequestExtra, identityMcpToolDefinition } from "@vease_tests/utils/server_utils";
import tool from "@vease_server/mcp/tools/export";

vi.setConfig({ testTimeout: 10_000 });

// The real @nuxtjs/mcp-toolkit/server pulls in Nitro internals vitest can't resolve.
vi.mock(import("@nuxtjs/mcp-toolkit/server"), () => ({
  defineMcpTool: identityMcpToolDefinition,
}));

describe("export MCP tool", () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    stubControllerFetch(fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  test("saves a screenshot to filePath and returns its image", async () => {
    const directory = await fs.mkdtemp(path.join(os.tmpdir(), "vease-export-"));
    const filePath = path.join(directory, "shot.png");
    writesTheExport(fetchMock, "png bytes");

    const result = await tool.handler(
      {
        viewerId: undefined,
        kind: "screenshot",
        filePath,
        includeBackground: false,
        overwrite: undefined,
      },
      fakeMcpRequestExtra(),
    );

    expect(sentRequest(fetchMock)).toStrictEqual({
      url: controllerUrl("export/screenshot"),
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: { filePath, includeBackground: false },
    });
    expect(result).toStrictEqual({
      content: [
        {
          type: "image",
          data: Buffer.from("png bytes").toString("base64"),
          mimeType: "image/png",
        },
        { type: "text", text: `Exported the screenshot to ${filePath}` },
      ],
    });
    await expect(fs.readFile(filePath, "utf8")).resolves.toBe("png bytes");

    await fs.rm(directory, { recursive: true });
  });

  test("without filePath returns a JPEG screenshot and keeps no file", async () => {
    writesTheExport(fetchMock, "jpg bytes");

    const result = await tool.handler(
      {
        viewerId: undefined,
        kind: "screenshot",
        filePath: undefined,
        includeBackground: undefined,
        overwrite: undefined,
      },
      fakeMcpRequestExtra(),
    );

    const filePath = exportedPath(sentRequest(fetchMock).body);

    expect(path.dirname(filePath)).toBe(os.tmpdir());
    expect(path.extname(filePath)).toBe(".jpg");
    expect(result).toStrictEqual({
      content: [
        {
          type: "image",
          data: Buffer.from("jpg bytes").toString("base64"),
          mimeType: "image/jpeg",
        },
        { type: "text", text: "Screenshot of the Vease viewer" },
      ],
    });
    await expect(fs.access(filePath)).rejects.toThrow(/ENOENT/u);
  });

  test("rejects a project export without filePath", async () => {
    const result = await tool.handler(
      {
        viewerId: undefined,
        kind: "project",
        filePath: undefined,
        includeBackground: undefined,
        overwrite: undefined,
      },
      fakeMcpRequestExtra(),
    );

    expect(result).toBe("Error exporting: a project export needs filePath");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test("posts a project to /api/controller/export/project", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({ statusCode: 200, response: { filePath: "/tmp/scene.vease" } }),
    );

    const result = await tool.handler(
      {
        viewerId: undefined,
        kind: "project",
        filePath: "/tmp/scene.vease",
        includeBackground: undefined,
        overwrite: undefined,
      },
      fakeMcpRequestExtra(),
    );

    expect(sentRequest(fetchMock)).toMatchObject({
      url: controllerUrl("export/project"),
      body: { filePath: "/tmp/scene.vease" },
    });
    expect(result).toBe("Exported the project to /tmp/scene.vease");
  });

  test("rejects includeBackground on a project export without calling the controller", async () => {
    const result = await tool.handler(
      {
        viewerId: undefined,
        kind: "project",
        filePath: "/tmp/scene.vease",
        includeBackground: true,
        overwrite: undefined,
      },
      fakeMcpRequestExtra(),
    );

    expect(result).toBe("Error exporting: includeBackground cannot be given to a project export");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test("forwards overwrite on a screenshot", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({ statusCode: 200, response: { filePath: "/tmp/shot.png" } }),
    );
    vi.spyOn(fs, "readFile").mockResolvedValueOnce(Buffer.from("png bytes"));

    await tool.handler(
      {
        viewerId: undefined,
        kind: "screenshot",
        filePath: "/tmp/shot.png",
        includeBackground: undefined,
        overwrite: true,
      },
      fakeMcpRequestExtra(),
    );

    expect(sentRequest(fetchMock)).toMatchObject({
      url: controllerUrl("export/screenshot"),
      body: { filePath: "/tmp/shot.png", overwrite: true },
    });
  });

  test("forwards overwrite on a project", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({ statusCode: 200, response: { filePath: "/tmp/scene.vease" } }),
    );

    const result = await tool.handler(
      {
        viewerId: undefined,
        kind: "project",
        filePath: "/tmp/scene.vease",
        includeBackground: undefined,
        overwrite: true,
      },
      fakeMcpRequestExtra(),
    );

    expect(sentRequest(fetchMock)).toStrictEqual({
      url: controllerUrl("export/project"),
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: { filePath: "/tmp/scene.vease", overwrite: true },
    });
    expect(result).toBe("Exported the project to /tmp/scene.vease");
  });

  test("forwards the controller error", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(
        { description: "/tmp/shot.png already exists; choose another path" },
        { failed: true },
      ),
    );

    const result = await tool.handler(
      {
        viewerId: undefined,
        kind: "screenshot",
        filePath: "/tmp/shot.png",
        includeBackground: undefined,
        overwrite: undefined,
      },
      fakeMcpRequestExtra(),
    );

    expect(result).toBe("Error exporting: /tmp/shot.png already exists; choose another path");
  });
});
