// Local imports
import schemas, { type ControllerViewersCreateResponse } from "vease/vease_typed_schemas.js";
import { defineTypedEventHandler } from "@ogw_server/utils/typed_handler";
import { dispatchCommand } from "@vease_server/utils/command_bus";

export default defineTypedEventHandler(schemas.api.controller.viewers.create, async (params) => {
  const response = await dispatchCommand<ControllerViewersCreateResponse["response"]>(
    "create-viewer",
    params,
  );
  return { statusCode: 200, response };
});
