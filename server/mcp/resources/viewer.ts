// Third party imports
import type { ReadResourceResult } from "@modelcontextprotocol/sdk/types.js";
import { defineMcpResource } from "@nuxtjs/mcp-toolkit/server";

// Local imports
import { readControllerResource } from "@vease_server/mcp/utils/controller_resource";

async function readViewer(uri: URL, viewerId?: string): Promise<ReadResourceResult> {
  const query = viewerId === undefined ? "" : `?${new URLSearchParams({ viewerId })}`;
  const result = await readControllerResource(
    uri,
    `/api/controller/viewer/state${query}`,
    "Error reading the viewer state",
  );
  return result;
}

export default defineMcpResource({
  name: "vease-viewer",
  description:
    "The Vease viewer state: the current camera (position, focalPoint, viewUp, viewAngle, " +
    "distance; absent until the viewer showed something), the current z scaling, the saved " +
    "camera positions (ID and name) and the available camera orientations. It is the first " +
    "viewer; vease://viewer/{viewerId} reads another one.",
  uri: "vease://viewer",
  metadata: { mimeType: "application/json" },
  // oxlint-disable-next-line require-await -- the handler must return a promise
  handler: async (uri: URL) => readViewer(uri),
});

export { readViewer };
