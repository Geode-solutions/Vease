// Third party imports
import { type Mock, vi } from "vitest";
import type { ToolExecutionOptions } from "ai";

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

async function loadLlm(
  clients: Record<string, FakeClient>,
  extensionPorts = false,
): Promise<LlmModule> {
  vi.resetModules();
  const mcp = await import("@ai-sdk/mcp");
  // oxlint-disable-next-line require-await -- mockImplementation must return a promise, like the real client factory
  vi.mocked(mcp.createMCPClient).mockImplementation(async ({ transport }) => {
    // oxlint-disable-next-line no-unsafe-type-assertion -- the http transport config carries the url
    const { url } = transport as { url: string };
    const client = clients[url];
    if (client === undefined) {
      throw new Error(`unreachable ${url}`);
    }
    // oxlint-disable-next-line no-unsafe-type-assertion -- the fake client only implements the members the chat uses
    return client as unknown as Awaited<ReturnType<typeof mcp.createMCPClient>>;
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

async function readResourceTool(
  llm: Awaited<ReturnType<typeof loadLlm>>,
): Promise<ReadResourceTool> {
  const tools = await llm.getChatTools();
  // oxlint-disable-next-line no-unsafe-type-assertion -- the synthetic tool is built by createReadResourceTool with exactly this shape
  return tools["read-resource"] as unknown as ReadResourceTool;
}

export { MODELING_PORT, dataClient, fakeClient, loadLlm, readResourceTool };
