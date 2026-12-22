// Local imports
import schemas, { type ControllerViewersListResponse } from "vease/vease_typed_schemas.js";
import { defineTypedEventHandler } from "@ogw_server/utils/typed_handler";
import { dispatchCommand } from "@vease_server/utils/command_bus";

export default defineTypedEventHandler(schemas.api.controller.viewers.list, async () => {
  const response = await dispatchCommand<ControllerViewersListResponse["response"]>(
    "list-viewers",
    {},
  );
  return { statusCode: 200, response };
});
