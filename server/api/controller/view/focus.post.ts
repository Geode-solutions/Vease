// Local imports
import schemas, { type ControllerViewFocusResponse } from "vease/vease_typed_schemas.js";
import { defineTypedEventHandler } from "@ogw_server/utils/typed_handler";
import { dispatchCommand } from "@vease_server/utils/command_bus";

export default defineTypedEventHandler(schemas.api.controller.view.focus, async (params) => {
  const response = await dispatchCommand<ControllerViewFocusResponse["response"]>(
    "focus-view",
    params,
  );
  return { statusCode: 200, response };
});
