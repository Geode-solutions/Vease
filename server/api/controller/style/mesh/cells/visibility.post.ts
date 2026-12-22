// Local imports
import schemas, {
  type ControllerStyleMeshCellsVisibilityResponse,
} from "vease/vease_typed_schemas.js";
import { defineTypedEventHandler } from "@ogw_server/utils/typed_handler";
import { dispatchCommand } from "@vease_server/utils/command_bus";

export default defineTypedEventHandler(
  schemas.api.controller.style.mesh.cells.visibility,
  async (params) => {
    const response = await dispatchCommand<ControllerStyleMeshCellsVisibilityResponse["response"]>(
      "style/mesh/cells/visibility",
      params,
    );
    return { statusCode: 200, response };
  },
);
