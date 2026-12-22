// Local imports
import schemas, { type ControllerViewRestoreResponse } from "vease/vease_typed_schemas.js";
import { defineTypedEventHandler } from "@ogw_server/utils/typed_handler";
import { dispatchCommand } from "@vease_server/utils/command_bus";

export default defineTypedEventHandler(schemas.api.controller.view.restore, async (params) => {
  const response = await dispatchCommand<ControllerViewRestoreResponse["response"]>(
    "restore-view",
    params,
  );
  return { statusCode: 200, response };
});
