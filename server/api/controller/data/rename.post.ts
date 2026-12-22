// Local imports
import schemas, { type ControllerDataRenameResponse } from "vease/vease_typed_schemas.js";
import { defineTypedEventHandler } from "@ogw_server/utils/typed_handler";
import { dispatchCommand } from "@vease_server/utils/command_bus";

export default defineTypedEventHandler(schemas.api.controller.data.rename, async (params) => {
  const response = await dispatchCommand<ControllerDataRenameResponse["response"]>(
    "rename-data",
    params,
  );
  return { statusCode: 200, response };
});
