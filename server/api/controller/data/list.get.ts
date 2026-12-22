// Local imports
import schemas, { type ControllerDataListResponse } from "vease/vease_typed_schemas.js";
import { defineTypedEventHandler } from "@ogw_server/utils/typed_handler";
import { dispatchCommand } from "@vease_server/utils/command_bus";

export default defineTypedEventHandler(schemas.api.controller.data.list, async () => {
  const response = await dispatchCommand<ControllerDataListResponse["response"]>("list-data", {});
  return { statusCode: 200, response };
});
