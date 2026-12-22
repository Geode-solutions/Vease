// Local imports
import schemas, { type ControllerViewersSyncResponse } from "vease/vease_typed_schemas.js";
import { defineTypedEventHandler } from "@ogw_server/utils/typed_handler";
import { dispatchCommand } from "@vease_server/utils/command_bus";

export default defineTypedEventHandler(schemas.api.controller.viewers.sync, async (params) => {
  const response = await dispatchCommand<ControllerViewersSyncResponse["response"]>(
    "sync-viewers",
    params,
  );
  return { statusCode: 200, response };
});
