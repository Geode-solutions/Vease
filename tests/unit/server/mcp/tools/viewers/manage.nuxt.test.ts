import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import {
  controllerUrl,
  jsonResponse,
  sentRequest,
  stubControllerFetch,
} from "@vease_tests/unit/server/mcp/tools/controller_fetch";
import { fakeMcpRequestExtra, identityMcpToolDefinition } from "@vease_tests/utils/server_utils";
import tool from "@vease_server/mcp/tools/viewers/manage";

vi.setConfig({ testTimeout: 10_000 });

// The real @nuxtjs/mcp-toolkit/server pulls in Nitro internals vitest can't resolve.
vi.mock(import("@nuxtjs/mcp-toolkit/server"), () => ({
  defineMcpTool: identityMcpToolDefinition,
}));

const THREE = 3;
const VIEWERS = { viewers: [{ id: "viewer_1", name: "Viewer 1" }], links: [], maxViewers: 4 };

type ToolInput = Parameters<typeof tool.handler>[0];

function toolInput(input: Pick<ToolInput, "action"> & Partial<ToolInput>): ToolInput {
  return {
    sourceId: undefined,
    synced: undefined,
    viewerId: undefined,
    count: undefined,
    viewerIds: undefined,
    ...input,
  };
}

describe("manage-viewers MCP tool", () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    stubControllerFetch(fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  test.each([
    { action: "create" as const, params: { sourceId: "viewer_1", synced: true } },
    { action: "close" as const, params: { viewerId: "viewer_2" } },
    { action: "count" as const, params: { count: THREE } },
    {
      action: "sync" as const,
      params: { synced: true, viewerIds: ["viewer_1", "viewer_2"] as [string, string] },
    },
  ])(
    "posts $action to /api/controller/viewers/$action without the action",
    async ({ action, params }) => {
      fetchMock.mockResolvedValue(jsonResponse({ statusCode: 200, response: VIEWERS }));

      const result = await tool.handler(toolInput({ action, ...params }), fakeMcpRequestExtra());

      expect(sentRequest(fetchMock)).toStrictEqual({
        url: controllerUrl(`viewers/${action}`),
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: params,
      });
      expect(result).toBe(`Viewers managed (${action}): ${JSON.stringify(VIEWERS)}`);
    },
  );

  test("rejects params the action does not take without calling the controller", async () => {
    const result = await tool.handler(
      toolInput({ action: "close", viewerId: "viewer_2", count: THREE }),
      fakeMcpRequestExtra(),
    );

    expect(result).toBe("Error managing viewers: count cannot be given to close");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test("forwards the controller error", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({ description: "The last viewer cannot be closed" }, { failed: true }),
    );

    const result = await tool.handler(
      toolInput({ action: "close", viewerId: "viewer_1" }),
      fakeMcpRequestExtra(),
    );

    expect(result).toBe("Error managing viewers: The last viewer cannot be closed");
  });
});
