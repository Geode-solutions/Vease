// Local imports
import schemas, { type ControllerStyleMeshEdgesWidthResponse } from "vease/vease_typed_schemas.js";
import { defineTypedEventHandler } from "@ogw_server/utils/typed_handler";
import { dispatchCommand } from "@vease_server/utils/command_bus";

export default defineTypedEventHandler(
  schemas.api.controller.style.mesh.edges.width,
  async (params) => {
    const response = await dispatchCommand<ControllerStyleMeshEdgesWidthResponse["response"]>(
      "style/mesh/edges/width",
      params,
    );
    return { statusCode: 200, response };
  },
);
