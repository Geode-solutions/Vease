// Local imports
import schemas, { type ControllerFilterSliceResponse } from "vease/vease_typed_schemas.js";
import { defineTypedEventHandler } from "@ogw_server/utils/typed_handler";
import { dispatchCommand } from "@vease_server/utils/command_bus";

export default defineTypedEventHandler(schemas.api.controller.filter.slice, async (params) => {
  const response = await dispatchCommand<ControllerFilterSliceResponse["response"]>(
    "apply-slice",
    params,
  );
  return { statusCode: 200, response };
});
