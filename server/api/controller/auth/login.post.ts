// Local imports
import schemas, { type ControllerAuthLoginResponse } from "vease/vease_typed_schemas.js";
import { defineTypedEventHandler } from "@ogw_server/utils/typed_handler";
import { dispatchCommand } from "@vease_server/utils/command_bus";

export default defineTypedEventHandler(schemas.api.controller.auth.login, async (params) => {
  const response = await dispatchCommand<ControllerAuthLoginResponse["response"]>(
    "auth-login",
    params,
  );
  return { statusCode: 200, response };
});
