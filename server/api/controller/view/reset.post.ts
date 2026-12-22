// Local imports
import schemas, { type ControllerViewResetResponse } from "vease/vease_typed_schemas.js";
import { defineTypedEventHandler } from "@ogw_server/utils/typed_handler";
import { dispatchCommand } from "@vease_server/utils/command_bus";

export default defineTypedEventHandler(schemas.api.controller.view.reset, async (params) => {
  const response = await dispatchCommand<ControllerViewResetResponse["response"]>(
    "reset-view",
    params,
  );
  return { statusCode: 200, response };
});
