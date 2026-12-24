// Third party imports
import { defineMcpTool } from "@nuxtjs/mcp-toolkit/server";
import { z } from "zod";

// Local imports
import { callControllerAction } from "@vease_server/mcp/utils/controller_api";
import { controllerResponse } from "@vease_server/mcp/utils/controller_response";

export default defineMcpTool({
  name: "show-feature",
  description:
    "Shows the user where a feature of the Vease interface is, or how to use it. It does not run " +
    "the feature. Use it when the user asks how to do something themselves, along with a short " +
    "answer. Modes: highlight (the button of the feature, or the one that leads to it, stands " +
    "out until the user clicks it) and video (its demo opens over the app). It returns the name " +
    "of the feature and its place; when isOnPage is false, tell the user how to get to that " +
    "place, where the button will stand out. The error of an unknown id lists the ids.",
  inputSchema: {
    featureId: z
      .string()
      .min(1)
      .describe("Id of the feature, such as viewerTools.clippingPlanes or dataStyle.width"),
    mode: z.enum(["highlight", "video"]).describe("How to show it"),
  },
  handler: async (params) => {
    const result = await callControllerAction("/api/controller/interface/show_feature", params, {
      accepted: ["featureId", "mode"],
      context: "to show a feature",
      errorPrefix: "Error showing the feature",
    });
    if (!result.ok) {
      return result.message;
    }
    return `Feature shown (${params.mode}): ${JSON.stringify(controllerResponse(result.payload))}`;
  },
});
