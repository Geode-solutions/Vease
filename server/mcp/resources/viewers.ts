// Third party imports
import type { ReadResourceResult } from "@modelcontextprotocol/sdk/types.js";
import { defineMcpResource } from "@nuxtjs/mcp-toolkit/server";

// Local imports
import { readControllerResource } from "@vease_server/mcp/utils/controller_resource";

async function readViewers(uri: URL): Promise<ReadResourceResult> {
  const result = await readControllerResource(
    uri,
    "/api/controller/viewers/list",
    "Error reading the viewers",
  );
  return result;
}

export default defineMcpResource({
  name: "vease-viewers",
  description:
    "The viewers open in Vease: each one's ID (viewer_<n>) and name, the pairs of linked " +
    "viewers (they share the camera) and the maximum number of viewers. Pass an ID as viewerId " +
    "to the tools to act on that viewer.",
  uri: "vease://viewers",
  metadata: { mimeType: "application/json" },
  handler: readViewers,
});

export { readViewers };
