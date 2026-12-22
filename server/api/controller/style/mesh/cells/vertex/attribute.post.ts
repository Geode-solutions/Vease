// Local imports
import schemas, {
  type ControllerStyleMeshCellsVertexAttributeResponse,
} from "vease/vease_typed_schemas.js";
import { defineTypedEventHandler } from "@ogw_server/utils/typed_handler";
import { dispatchCommand } from "@vease_server/utils/command_bus";

export default defineTypedEventHandler(
  schemas.api.controller.style.mesh.cells.vertex.attribute,
  async (params) => {
    const response = await dispatchCommand<
      ControllerStyleMeshCellsVertexAttributeResponse["response"]
    >("style/mesh/cells/vertex/attribute", params);
    return { statusCode: 200, response };
  },
);
