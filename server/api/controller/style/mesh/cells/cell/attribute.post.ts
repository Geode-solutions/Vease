// Local imports
import schemas, {
  type ControllerStyleMeshCellsCellAttributeResponse,
} from "vease/vease_typed_schemas.js";
import { defineTypedEventHandler } from "@ogw_server/utils/typed_handler";
import { dispatchCommand } from "@vease_server/utils/command_bus";

export default defineTypedEventHandler(
  schemas.api.controller.style.mesh.cells.cell.attribute,
  async (params) => {
    const response = await dispatchCommand<
      ControllerStyleMeshCellsCellAttributeResponse["response"]
    >("style/mesh/cells/cell/attribute", params);
    return { statusCode: 200, response };
  },
);
