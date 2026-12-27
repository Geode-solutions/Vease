import {
  MODELING_PORT,
  dataClient,
  fakeClient,
  loadLlm,
  readResourceTool,
} from "@vease_tests/utils/llm_harness";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { getAppBaseUrl, getExtensionServerPorts } from "@ogw_server/utils/server_config";
import { MICROSERVICES_TOKEN_ENV } from "@ogw_server/utils/microservices_token";
import type { ToolExecutionOptions } from "ai";
import { appMode } from "@ogw_shared/app_mode";
import { createMCPClient } from "@ai-sdk/mcp";
import { getChatTools } from "@vease_server/utils/llm";
import { setServerMode } from "@vease_tests/utils/server_mode";

vi.setConfig({ testTimeout: 10_000 });

const ONCE = 1;
const TWICE = 2;

vi.mock(import("@ai-sdk/mcp"), () => ({
  // oxlint-disable-next-line no-unsafe-type-assertion -- mock only implements the `tools` and resource members this codebase uses, not the full SDK client shape
  createMCPClient: vi.fn<typeof createMCPClient>().mockResolvedValue({
    tools: vi
      .fn<() => Promise<{ search_tools: Record<string, unknown> }>>()
      .mockResolvedValue({ search_tools: {} }),
    listResources: vi.fn<() => Promise<unknown>>().mockResolvedValue({ resources: [] }),
    listResourceTemplates: vi
      .fn<() => Promise<unknown>>()
      .mockResolvedValue({ resourceTemplates: [] }),
    readResource: vi.fn<() => Promise<unknown>>().mockResolvedValue({ contents: [] }),
  } as unknown as Awaited<ReturnType<typeof createMCPClient>>),
}));

vi.mock(import("@ogw_server/utils/server_config"), () => ({
  getAppBaseUrl: vi.fn<typeof getAppBaseUrl>().mockReturnValue("http://localhost:3000"),
  getExtensionServerPorts: vi.fn<typeof getExtensionServerPorts>().mockReturnValue(new Map()),
}));

const DATA_URL = "http://localhost:3000/mcp";
const MODELING_URL = `http://127.0.0.1:${MODELING_PORT}/mcp`;
const INSTANCE_HEADERS = { Authorization: "Bearer instance-token" };
const TOOL_OPTIONS: ToolExecutionOptions<undefined> = {
  toolCallId: "call",
  messages: [],
  context: undefined,
};

describe("the LLM server utilities", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setServerMode(appMode.CLOUD_SERVER);
    vi.stubEnv(MICROSERVICES_TOKEN_ENV, "instance-token");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  describe("the getChatTools helper", () => {
    test("connects once to the MCP server and returns its tool definitions", async () => {
      const tools = await getChatTools();
      await getChatTools();

      expect(createMCPClient).toHaveBeenCalledExactlyOnceWith({
        transport: { type: "http", url: "http://localhost:3000/mcp", headers: INSTANCE_HEADERS },
      });
      expect(tools).toStrictEqual({ search_tools: {} });
    });
  });

  test.each([
    { mode: appMode.CLOUD_SERVER, appHeaders: INSTANCE_HEADERS },
    { mode: appMode.BROWSER, appHeaders: {} },
    { mode: appMode.DESKTOP, appHeaders: {} },
  ])(
    "sends $appHeaders to its own MCP server in $mode mode, and the instance token to the one of an extension",
    async ({ mode, appHeaders }) => {
      setServerMode(mode);
      const llm = await loadLlm({ [DATA_URL]: dataClient(), [MODELING_URL]: fakeClient() }, true);
      const mcp = await import("@ai-sdk/mcp");

      await llm.getChatTools();

      expect(mcp.createMCPClient).toHaveBeenCalledWith({
        transport: { type: "http", url: DATA_URL, headers: appHeaders },
      });
      expect(mcp.createMCPClient).toHaveBeenCalledWith({
        transport: { type: "http", url: MODELING_URL, headers: INSTANCE_HEADERS },
      });
    },
  );

  describe("the resources exposed to the chat", () => {
    test("adds a read-resource tool listing every resource and template", async () => {
      const llm = await loadLlm({ [DATA_URL]: dataClient() });

      const tool = await readResourceTool(llm);

      expect(tool.description).toContain("Read application state. Available resources:");
      expect(tool.description).toContain("- vease://data: Loaded objects");
      expect(tool.description).toContain("- vease://viewer: Viewer state");
      expect(tool.description).toContain("- vease://data/{id}: One object");
    });

    test("routes a templated uri to the client that declared it", async () => {
      const modeling = fakeClient({
        resourceTemplates: [
          {
            uriTemplate: "vease-modeling://horizon-stack/{id}",
            name: "stack",
            description: "A horizon stack",
          },
        ],
        text: "stack-json",
      });
      const data = dataClient();
      const llm = await loadLlm({ [DATA_URL]: data, [MODELING_URL]: modeling }, true);

      const tool = await readResourceTool(llm);
      const result = await tool.execute(
        { uri: "vease-modeling://horizon-stack/abc" },
        TOOL_OPTIONS,
      );

      expect(modeling.readResource).toHaveBeenCalledWith({
        uri: "vease-modeling://horizon-stack/abc",
      });
      expect(data.readResource).not.toHaveBeenCalled();
      expect(result).toBe("stack-json");
    });

    test("returns an unknown-resource message listing what exists", async () => {
      const llm = await loadLlm({ [DATA_URL]: dataClient() });

      const tool = await readResourceTool(llm);
      const result = await tool.execute({ uri: "vease://nope" }, TOOL_OPTIONS);

      expect(result).toBe(
        'Unknown resource "vease://nope". Available: vease://data, vease://viewer, vease://data/{id}',
      );
    });

    test("returns an error message when the read fails", async () => {
      const data = dataClient();
      data.readResource.mockRejectedValue(new Error("boom"));
      const llm = await loadLlm({ [DATA_URL]: data });

      const tool = await readResourceTool(llm);

      await expect(tool.execute({ uri: "vease://data" }, TOOL_OPTIONS)).resolves.toBe(
        "Error reading vease://data: boom",
      );
    });

    test("omits read-resource when no client has resources", async () => {
      const llm = await loadLlm({ [DATA_URL]: fakeClient() });

      const tools = await llm.getChatTools();

      expect(tools).not.toHaveProperty("read-resource");
    });

    test("still returns tools when one client fails to list resources", async () => {
      const broken = fakeClient();
      broken.tools.mockResolvedValue({ broken_tool: {} });
      broken.listResources.mockRejectedValue(new Error("no resources"));
      const llm = await loadLlm({ [DATA_URL]: dataClient(), [MODELING_URL]: broken }, true);

      const tools = await llm.getChatTools();

      expect(tools).toHaveProperty("broken_tool");
      expect(tools).toHaveProperty("read-resource");
    });

    test("keeps the templates when listing the plain resources fails, and vice versa", async () => {
      const noResources = dataClient();
      noResources.listResources.mockRejectedValue(new Error("no resources"));
      const noTemplates = fakeClient({
        resources: [{ uri: "vease-modeling://stacks", name: "stacks", description: "Stacks" }],
      });
      noTemplates.listResourceTemplates.mockRejectedValue(new Error("no templates"));
      const llm = await loadLlm({ [DATA_URL]: noResources, [MODELING_URL]: noTemplates }, true);

      const tool = await readResourceTool(llm);

      expect(tool.description).toContain("- vease://data/{id}: One object");
      expect(tool.description).not.toContain("- vease://data: Loaded objects");
      expect(tool.description).toContain("- vease-modeling://stacks: Stacks");
    });

    test("reuses the client across calls when listing resources fails", async () => {
      const broken = fakeClient();
      broken.listResources.mockRejectedValue(new Error("no resources capability"));
      const llm = await loadLlm({ [DATA_URL]: broken });
      const mcp = await import("@ai-sdk/mcp");

      await llm.getChatTools();
      await llm.getChatTools();

      expect(mcp.createMCPClient).toHaveBeenCalledExactlyOnceWith({
        transport: { type: "http", url: DATA_URL, headers: INSTANCE_HEADERS },
      });
    });

    test("lists the resources of a server once across calls", async () => {
      const data = dataClient();
      const llm = await loadLlm({ [DATA_URL]: data });

      await llm.getChatTools();
      await llm.getChatTools();

      expect(data.listResources).toHaveBeenCalledTimes(ONCE);
      expect(data.listResourceTemplates).toHaveBeenCalledTimes(ONCE);
    });

    test("lists the resources again once the server failed", async () => {
      const data = dataClient();
      data.tools.mockRejectedValueOnce(new Error("disconnected"));
      const llm = await loadLlm({ [DATA_URL]: data });

      await llm.getChatTools();
      await llm.getChatTools();

      expect(data.listResources).toHaveBeenCalledTimes(TWICE);
    });

    test("readDataContext returns the text of vease://data", async () => {
      const llm = await loadLlm({ [DATA_URL]: dataClient() });

      await expect(llm.readDataContext()).resolves.toBe('{"data":[]}');
    });

    test("readDataContext returns undefined when the read fails", async () => {
      const data = dataClient();
      data.readResource.mockRejectedValue(new Error("boom"));
      const llm = await loadLlm({ [DATA_URL]: data });

      await expect(llm.readDataContext()).resolves.toBeUndefined();
    });
  });
});
