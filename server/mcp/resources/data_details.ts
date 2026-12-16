// Third party imports
import type { ReadResourceResult } from "@modelcontextprotocol/sdk/types.js";
import { ResourceTemplate } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { Variables } from "@modelcontextprotocol/sdk/shared/uriTemplate.js";
import { defineMcpResource } from "@nuxtjs/mcp-toolkit/server";

// Local imports
import { readControllerResource } from "@vease_server/mcp/utils/controller_resource";

async function readDataDetails(uri: URL, { id, viewerId }: Variables): Promise<ReadResourceResult> {
  if (typeof id !== "string") {
    throw new TypeError(`Invalid data ID in ${uri.href}`);
  }
  if (viewerId !== undefined && typeof viewerId !== "string") {
    throw new TypeError(`Invalid viewer ID in ${uri.href}`);
  }
  const query = new URLSearchParams({ id });
  if (viewerId !== undefined) {
    query.set("viewerId", viewerId);
  }
  const result = await readControllerResource(
    uri,
    `/api/controller/data/details?${query}`,
    "Error reading data details",
  );
  return result;
}

export default defineMcpResource({
  name: "vease-data-details",
  description:
    "Details of one item loaded in Vease (ID from vease://data): its stylable targets " +
    "(mesh elements, or model points, edges and component types), its model components " +
    "(geode ID, name, type): mesh components (Corner, Line, Surface, Block) with their style, " +
    "collection components with the geode IDs of the components they hold as items (style " +
    "those with set-style componentIds), its " +
    "attributes per target and location with their value range " +
    "and time steps, and its current style (the first viewer's; vease://viewer/{viewerId}/data/{id} reads another viewer's). An image has no targets nor attributes and gives " +
    "its dimension (2 or 3).",
  uri: new ResourceTemplate("vease://data/{id}", { list: undefined }),
  metadata: { mimeType: "application/json" },
  handler: readDataDetails,
});

export { readDataDetails };
