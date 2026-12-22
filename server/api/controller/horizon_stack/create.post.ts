// Local imports
import schemas, { type ControllerHorizonStackCreateResponse } from "vease/vease_typed_schemas.js";
import { defineTypedEventHandler } from "@ogw_server/utils/typed_handler";
import { dispatchCommand } from "@vease_server/utils/command_bus";

export default defineTypedEventHandler(
  schemas.api.controller.horizon_stack.create,
  async (params) => {
    const response = await dispatchCommand<ControllerHorizonStackCreateResponse["response"]>(
      "create-horizon-stack",
      params,
    );
    return { statusCode: 200, response };
  },
);
