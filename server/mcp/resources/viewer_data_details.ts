// Third party imports
import { ResourceTemplate } from "@modelcontextprotocol/sdk/server/mcp.js";
import { defineMcpResource } from "@nuxtjs/mcp-toolkit/server";

// Local imports
import { readDataDetails } from "@vease_server/mcp/resources/data_details";

export default defineMcpResource({
  name: "vease-viewer-data-details",
  description:
    "Details of one item loaded in Vease (ID from vease://data) with its current style in one " +
    "viewer (viewerId from vease://viewers), as in vease://data/{id}, which gives the first " +
    "viewer's style.",
  uri: new ResourceTemplate("vease://viewer/{viewerId}/data/{id}", { list: undefined }),
  metadata: { mimeType: "application/json" },
  handler: readDataDetails,
});
