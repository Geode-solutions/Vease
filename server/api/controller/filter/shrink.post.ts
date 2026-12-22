// Local imports
import schemas, { type ControllerFilterShrinkResponse } from "vease/vease_typed_schemas.js";
import { defineTypedEventHandler } from "@ogw_server/utils/typed_handler";
import { dispatchCommand } from "@vease_server/utils/command_bus";

export default defineTypedEventHandler(schemas.api.controller.filter.shrink, async (params) => {
  const response = await dispatchCommand<ControllerFilterShrinkResponse["response"]>(
    "apply-shrink",
    params,
  );
  return { statusCode: 200, response };
});
