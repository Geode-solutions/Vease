// Local imports
import schemas, { type ControllerViewersCountResponse } from "vease/vease_typed_schemas.js";
import { defineTypedEventHandler } from "@ogw_server/utils/typed_handler";
import { dispatchCommand } from "@vease_server/utils/command_bus";

export default defineTypedEventHandler(schemas.api.controller.viewers.count, async (params) => {
  const response = await dispatchCommand<ControllerViewersCountResponse["response"]>(
    "set-viewer-count",
    params,
  );
  return { statusCode: 200, response };
});
