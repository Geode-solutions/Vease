import { type AccessSnippet, accessSnippets, accessUrl } from "@vease/utils/external_access";
import { describe, expect, test, vi } from "vitest";

vi.setConfig({ testTimeout: 10_000 });

const MCP_CONFIG = `{
  "mcpServers": {
    "vease-cloud": {
      "type": "http",
      "url": "https://abc.a.run.app/server/mcp",
      "headers": {
        "Authorization": "Bearer tok"
      }
    }
  }
}`;

const EXPECTED_SNIPPETS: AccessSnippet[] = [
  {
    id: "python",
    title: "Python",
    text: 'from vease import Vease\n\nvease = Vease.connect("https://abc.a.run.app/server", token="tok")\nprint(vease.data.list())',
  },
  {
    id: "claude_code",
    title: "Claude Code",
    text: 'claude mcp add --transport http vease-cloud https://abc.a.run.app/server/mcp --header "Authorization: Bearer tok"',
    hint: "Already added for another instance? Run claude mcp remove vease-cloud first.",
  },
  { id: "mcp", title: "Other MCP clients", text: MCP_CONFIG },
  {
    id: "http",
    title: "HTTP",
    text: 'curl -H "Authorization: Bearer tok" https://abc.a.run.app/server/api/controller/data/list',
  },
];

describe("the access of a script or an agent", () => {
  test.each(["https://abc.a.run.app:443/server", "https://abc.a.run.app/server/"])(
    "is given as ready-to-paste snippets for %s",
    (baseUrl) => {
      expect(accessSnippets(baseUrl, "tok")).toStrictEqual(EXPECTED_SNIPPETS);
    },
  );

  test.each([
    { baseUrl: "https://abc.a.run.app:443/server", url: "https://abc.a.run.app/server" },
    { baseUrl: "https://abc.a.run.app/server/", url: "https://abc.a.run.app/server" },
    { baseUrl: "https://abc.a.run.app:8443/server", url: "https://abc.a.run.app:8443/server" },
  ])("names $baseUrl as $url", ({ baseUrl, url }) => {
    expect(accessUrl(baseUrl)).toBe(url);
  });
});
