// Third party imports
import { type Mock, vi } from "vitest";
import type { ToolExecutionOptions } from "ai";
import type { createMCPClient } from "@ai-sdk/mcp";

// Local imports
import type { getChatTools, readDataContext } from "@vease_server/utils/llm";

const MODELING_PORT = 9001;

interface LlmModule {
  getChatTools: typeof getChatTools;
  readDataContext: typeof readDataContext;
}

interface ResourceInfo {
  uri?: string;
  uriTemplate?: string;
  name: string;
  description: string;
}

interface FakeClient {
  tools: Mock<() => Promise<Record<string, unknown>>>;
  listResources: Mock<() => Promise<unknown>>;
  listResourceTemplates: Mock<() => Promise<unknown>>;
  readResource: Mock<(args: { uri: string }) => Promise<unknown>>;
}

interface ReadResourceTool {
  description: string;
  execute: (input: { uri: string }, options: ToolExecutionOptions<undefined>) => Promise<string>;
}

type McpClient = Awaited<ReturnType<typeof createMCPClient>>;

function fakeClient({
  resources = [],
  resourceTemplates = [],
  text = "",
}: {
  resources?: ResourceInfo[];
  resourceTemplates?: ResourceInfo[];
  text?: string;
} = {}): FakeClient {
  return {
    tools: vi.fn<() => Promise<Record<string, unknown>>>().mockResolvedValue({}),
    listResources: vi.fn<() => Promise<unknown>>().mockResolvedValue({ resources }),
    listResourceTemplates: vi.fn<() => Promise<unknown>>().mockResolvedValue({ resourceTemplates }),
    readResource: vi
      .fn<(args: { uri: string }) => Promise<unknown>>()
      .mockResolvedValue({ contents: [{ uri: "x", text }] }),
  };
}

function dataClient(): FakeClient {
  return fakeClient({
    resources: [
      { uri: "vease://data", name: "data", description: "Loaded objects" },
      { uri: "vease://viewer", name: "viewer", description: "Viewer state" },
    ],
    resourceTemplates: [
      { uriTemplate: "vease://data/{id}", name: "data-item", description: "One object" },
    ],
    text: '{"data":[]}',
  });
}

// The http transport config carries the url
function transportUrl(transport: unknown): string {
  if (
    typeof transport !== "object" ||
    transport === null ||
    !("url" in transport) ||
    typeof transport.url !== "string"
  ) {
    throw new Error("The MCP transport has no url");
  }
  return transport.url;
}

// The fake client only implements the members the chat uses
function isMcpClient(client: FakeClient): client is FakeClient & McpClient {
  return "tools" in client && "readResource" in client;
}

async function loadLlm(
  clients: Record<string, FakeClient>,
  extensionPorts = false,
): Promise<LlmModule> {
  vi.resetModules();
  const mcp = await import("@ai-sdk/mcp");
  vi.mocked(mcp.createMCPClient).mockImplementation(async ({ transport }) => {
    await Promise.resolve();
    const url = transportUrl(transport);
    const client = clients[url];
    if (client === undefined) {
      throw new Error(`unreachable ${url}`);
    }
    if (!isMcpClient(client)) {
      throw new Error(`not an MCP client ${url}`);
    }
    return client;
  });
  const config = await import("@ogw_server/utils/server_config");
  vi.mocked(config.getAppBaseUrl).mockReturnValue("http://localhost:3000");
  const ports = new Map<string, number>();
  if (extensionPorts) {
    ports.set("modeling", MODELING_PORT);
  }
  vi.mocked(config.getExtensionServerPorts).mockReturnValue(ports);
  return import("@vease_server/utils/llm");
}

// The synthetic tool is built by createReadResourceTool with exactly this shape
function isReadResourceTool(tool: unknown): tool is ReadResourceTool {
  return (
    typeof tool === "object" &&
    tool !== null &&
    "description" in tool &&
    typeof tool.description === "string" &&
    "execute" in tool &&
    typeof tool.execute === "function"
  );
}

async function readResourceTool(llm: LlmModule): Promise<ReadResourceTool> {
  const tools = await llm.getChatTools();
  const tool = tools["read-resource"];
  if (!isReadResourceTool(tool)) {
    throw new Error("The chat tools have no read-resource tool");
  }
  return tool;
}

export { MODELING_PORT, dataClient, fakeClient, loadLlm, readResourceTool };
export type { FakeClient };
