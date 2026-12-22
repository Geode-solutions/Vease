// Local imports
import schemas, { type ControllerStyleMeshCellsColorResponse } from "vease/vease_typed_schemas.js";
import { defineTypedEventHandler } from "@ogw_server/utils/typed_handler";
import { dispatchCommand } from "@vease_server/utils/command_bus";

export default defineTypedEventHandler(
  schemas.api.controller.style.mesh.cells.color,
  async (params) => {
    const response = await dispatchCommand<ControllerStyleMeshCellsColorResponse["response"]>(
      "style/mesh/cells/color",
      params,
    );
    return { statusCode: 200, response };
  },
);
