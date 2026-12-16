// Third party imports
import { defineMcpTool } from "@nuxtjs/mcp-toolkit/server";
import { z } from "zod";

// Local imports
import { callControllerAction } from "@vease_server/mcp/utils/controller_api";
import { controllerResponse } from "@vease_server/mcp/utils/controller_response";
import { viewerId } from "@vease_server/mcp/utils/controller_schemas";

const MAX_VIEWERS = 4;

const ACCEPTED = {
  create: ["sourceId", "synced"],
  close: ["viewerId"],
  count: ["count"],
  sync: ["synced", "viewerIds"],
} as const;

export default defineMcpTool({
  name: "manage-viewers",
  description:
    "The required way to open, close and link the viewers of Vease. Vease shows up to 4 " +
    "viewers; every viewer shows the same data, but the camera, z scaling, styles and filters " +
    "are per viewer, and linked viewers share the camera. Read vease://viewers for the viewers " +
    "and their links. Tools that take a viewerId act on that viewer, on the first one without " +
    "it. Actions: create (a new viewer; optional sourceId, a viewer to copy the camera, styles " +
    "and filters from, and synced to link it to that viewer), close (needs viewerId; the last " +
    "viewer cannot be closed), count (needs count, from 1 to 4: opens or closes viewers to " +
    "reach it) and sync (needs synced: true links, false unlinks; viewerIds is the pair of " +
    "two different viewers to link, without it every viewer is linked or unlinked). Linking " +
    "copies the camera of the first viewer of viewerIds to the other one (the first viewer's " +
    "camera to all without viewerIds): link before orienting or moving cameras. Every " +
    "action returns the viewers.",
  inputSchema: {
    action: z.enum(["create", "close", "count", "sync"]).describe("What to do with the viewers"),
    sourceId: viewerId.optional().describe("Viewer to copy from; for create"),
    synced: z.boolean().optional().describe("Link (true) or unlink (false); for create and sync"),
    viewerId: viewerId.optional().describe("Viewer to close; for close"),
    count: z
      .number()
      .int()
      .min(1)
      .max(MAX_VIEWERS)
      .optional()
      .describe("Viewers wanted; for count"),
    viewerIds: z
      .tuple([viewerId, viewerId])
      .optional()
      .describe("Two different viewers to link or unlink; for sync"),
  },
  handler: async ({ action, ...params }) => {
    const result = await callControllerAction(`/api/controller/viewers/${action}`, params, {
      accepted: ACCEPTED[action],
      context: `to ${action}`,
      errorPrefix: "Error managing viewers",
    });
    if (!result.ok) {
      return result.message;
    }
    return `Viewers managed (${action}): ${JSON.stringify(controllerResponse(result.payload))}`;
  },
});
