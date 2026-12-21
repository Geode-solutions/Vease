// Local imports
import schemas, { type ControllerDataDetailsResponse } from "vease/vease_typed_schemas.js";
import { defineTypedEventHandler } from "@ogw_server/utils/typed_handler";
import { dispatchCommand } from "@vease_server/utils/command_bus";
import { viewerScope } from "@vease_server/utils/viewer_scope";

export default defineTypedEventHandler(schemas.api.controller.data.details, async (params) => {
  const response = await dispatchCommand<ControllerDataDetailsResponse["response"]>(
    "data-details",
    {
      id: params.id,
      ...viewerScope(params),
    },
  );
  return { statusCode: 200, response };
});
