// Local imports
import schemas, { type ControllerDataDeleteResponse } from "vease/vease_typed_schemas.js";
import { defineTypedEventHandler } from "@ogw_server/utils/typed_handler";
import { dispatchCommand } from "@vease_server/utils/command_bus";

export default defineTypedEventHandler(schemas.api.controller.data.delete, async (params) => {
  const response = await dispatchCommand<ControllerDataDeleteResponse["response"]>(
    "delete-data",
    params,
  );
  return { statusCode: 200, response };
});
