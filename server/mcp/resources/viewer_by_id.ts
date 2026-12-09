// Third party imports
import { ResourceTemplate } from "@modelcontextprotocol/sdk/server/mcp.js";
import { defineMcpResource } from "@nuxtjs/mcp-toolkit/server";

// Local imports
import { readViewer } from "@vease_server/mcp/resources/viewer";

export default defineMcpResource({
  name: "vease-viewer-by-id",
  description:
    "The state of one Vease viewer (viewerId from vease://viewers): its camera, z scaling, " +
    "saved camera positions and available camera orientations, as in vease://viewer.",
  uri: new ResourceTemplate("vease://viewer/{viewerId}", { list: undefined }),
  metadata: { mimeType: "application/json" },
  handler: readViewer,
});
