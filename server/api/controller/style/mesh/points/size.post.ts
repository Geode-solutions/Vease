// Local imports
import schemas, { type ControllerStyleMeshPointsSizeResponse } from "vease/vease_typed_schemas.js";
import { defineTypedEventHandler } from "@ogw_server/utils/typed_handler";
import { dispatchCommand } from "@vease_server/utils/command_bus";

export default defineTypedEventHandler(
  schemas.api.controller.style.mesh.points.size,
  async (params) => {
    const response = await dispatchCommand<ControllerStyleMeshPointsSizeResponse["response"]>(
      "style/mesh/points/size",
      params,
    );
    return { statusCode: 200, response };
  },
);
