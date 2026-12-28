// Local imports
import type { DisplayText, Title } from "@ogw_front/types/ui";
import type { AuthToken } from "@ogw_front/types/server";
import type { Url } from "@ogw_front/types/files";

const MCP_SERVER_NAME = "vease-cloud";
const JSON_INDENT = 2;

// What to paste in a tool to give it access to this Vease
interface AccessSnippet {
  id: "python" | "claude_code" | "mcp" | "http";
  title: Title;
  text: DisplayText;
  hint?: DisplayText;
}

// The url without the default port of its protocol nor trailing slashes: routes are appended to it
function accessUrl(baseUrl: Url): Url {
  return new URL(baseUrl).href.replace(/\/+$/u, "");
}

function accessSnippets(baseUrl: Url, token: AuthToken): AccessSnippet[] {
  const url = accessUrl(baseUrl);
  const mcpUrl = `${url}/mcp`;
  const authorization = `Bearer ${token}`;
  const mcpConfig = {
    mcpServers: {
      [MCP_SERVER_NAME]: { type: "http", url: mcpUrl, headers: { Authorization: authorization } },
    },
  };
  return [
    {
      id: "python",
      title: "Python",
      text: `from vease import Vease

vease = Vease.connect("${url}", token="${token}")
print(vease.data.list())`,
    },
    {
      id: "claude_code",
      title: "Claude Code",
      text: `claude mcp add --transport http ${MCP_SERVER_NAME} ${mcpUrl} --header "Authorization: ${authorization}"`,
      hint: `Already added for another instance? Run claude mcp remove ${MCP_SERVER_NAME} first.`,
    },
    {
      id: "mcp",
      title: "Other MCP clients",
      text: JSON.stringify(mcpConfig, undefined, JSON_INDENT),
    },
    {
      id: "http",
      title: "HTTP",
      text: `curl -H "Authorization: ${authorization}" ${url}/api/controller/data/list`,
    },
  ];
}

export type { AccessSnippet };
export { accessSnippets, accessUrl };
