// Local imports
import schemas, { type ControllerDataCreateResponse } from "vease/vease_typed_schemas.js";
import { defineTypedEventHandler } from "@ogw_server/utils/typed_handler";
import { dispatchCommand } from "@vease_server/utils/command_bus";

export default defineTypedEventHandler(schemas.api.controller.data.create, async (params) => {
  const response = await dispatchCommand<ControllerDataCreateResponse["response"]>(
    "create-data",
    params,
  );
  return { statusCode: 200, response };
});
