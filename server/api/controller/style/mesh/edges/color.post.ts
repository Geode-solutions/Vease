// Local imports
import schemas, { type ControllerStyleMeshEdgesColorResponse } from "vease/vease_typed_schemas.js";
import { defineTypedEventHandler } from "@ogw_server/utils/typed_handler";
import { dispatchCommand } from "@vease_server/utils/command_bus";

export default defineTypedEventHandler(
  schemas.api.controller.style.mesh.edges.color,
  async (params) => {
    const response = await dispatchCommand<ControllerStyleMeshEdgesColorResponse["response"]>(
      "style/mesh/edges/color",
      params,
    );
    return { statusCode: 200, response };
  },
);
