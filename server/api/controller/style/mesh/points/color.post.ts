// Local imports
import schemas, { type ControllerStyleMeshPointsColorResponse } from "vease/vease_typed_schemas.js";
import { defineTypedEventHandler } from "@ogw_server/utils/typed_handler";
import { dispatchCommand } from "@vease_server/utils/command_bus";

export default defineTypedEventHandler(
  schemas.api.controller.style.mesh.points.color,
  async (params) => {
    const response = await dispatchCommand<ControllerStyleMeshPointsColorResponse["response"]>(
      "style/mesh/points/color",
      params,
    );
    return { statusCode: 200, response };
  },
);
