// Local imports
import schemas, { type ControllerViewerStateResponse } from "vease/vease_typed_schemas.js";
import { defineTypedEventHandler } from "@ogw_server/utils/typed_handler";
import { dispatchCommand } from "@vease_server/utils/command_bus";
import { viewerScope } from "@vease_server/utils/viewer_scope";

export default defineTypedEventHandler(schemas.api.controller.viewer.state, async (params) => {
  const response = await dispatchCommand<ControllerViewerStateResponse["response"]>(
    "viewer-state",
    viewerScope(params),
  );
  return { statusCode: 200, response };
});
