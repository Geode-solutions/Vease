// Local imports
import schemas, { type ControllerHorizonStackInfoResponse } from "vease/vease_typed_schemas.js";
import { defineTypedEventHandler } from "@ogw_server/utils/typed_handler";
import { dispatchCommand } from "@vease_server/utils/command_bus";

export default defineTypedEventHandler(
  schemas.api.controller.horizon_stack.info,
  async (params) => {
    const response = await dispatchCommand<ControllerHorizonStackInfoResponse["response"]>(
      "horizon-stack-info",
      { id: params.id },
    );
    return { statusCode: 200, response };
  },
);
