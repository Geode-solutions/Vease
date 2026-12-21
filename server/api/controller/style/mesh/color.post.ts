// Local imports
import schemas, { type ControllerStyleMeshColorResponse } from "vease/vease_typed_schemas.js";
import { defineTypedEventHandler } from "@ogw_server/utils/typed_handler";
import { dispatchCommand } from "@vease_server/utils/command_bus";

export default defineTypedEventHandler(schemas.api.controller.style.mesh.color, async (params) => {
  const response = await dispatchCommand<ControllerStyleMeshColorResponse["response"]>(
    "style/mesh/color",
    params,
  );
  return { statusCode: 200, response };
});
