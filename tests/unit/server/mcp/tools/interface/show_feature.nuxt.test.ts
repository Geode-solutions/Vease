import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import {
  controllerUrl,
  jsonResponse,
  sentRequest,
  stubControllerFetch,
} from "@vease_tests/unit/server/mcp/tools/controller_fetch";
import { fakeMcpRequestExtra, identityMcpToolDefinition } from "@vease_tests/utils/server_utils";
import tool from "@vease_server/mcp/tools/interface/show_feature";

vi.setConfig({ testTimeout: 10_000 });

// The real @nuxtjs/mcp-toolkit/server pulls in Nitro internals vitest can't resolve.
vi.mock(import("@nuxtjs/mcp-toolkit/server"), () => ({
  defineMcpTool: identityMcpToolDefinition,
}));

const PARAMS = { featureId: "viewerTools.ruler", mode: "highlight" as const };
const SHOWN = { name: "Ruler", place: "in the toolbar", isOnPage: true };

describe("show-feature MCP tool", () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    stubControllerFetch(fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  test("tells the model where the feature is", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ statusCode: 200, response: SHOWN }));

    const result = await tool.handler(PARAMS, fakeMcpRequestExtra());

    expect(sentRequest(fetchMock)).toStrictEqual({
      url: controllerUrl("interface/show_feature"),
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: PARAMS,
    });
    expect(result).toBe(`Feature shown (highlight): ${JSON.stringify(SHOWN)}`);
  });

  test("forwards the controller error", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({ description: 'Unknown feature "scissors"' }, { failed: true }),
    );

    const result = await tool.handler(PARAMS, fakeMcpRequestExtra());

    expect(result).toBe('Error showing the feature: Unknown feature "scissors"');
  });
});
