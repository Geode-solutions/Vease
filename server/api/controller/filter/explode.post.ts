// Local imports
import schemas, { type ControllerFilterExplodeResponse } from "vease/vease_typed_schemas.js";
import { defineTypedEventHandler } from "@ogw_server/utils/typed_handler";
import { dispatchCommand } from "@vease_server/utils/command_bus";

export default defineTypedEventHandler(schemas.api.controller.filter.explode, async (params) => {
  const response = await dispatchCommand<ControllerFilterExplodeResponse["response"]>(
    "apply-explode",
    params,
  );
  return { statusCode: 200, response };
});
