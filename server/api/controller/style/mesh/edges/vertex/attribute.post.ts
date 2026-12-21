// Local imports
import schemas, {
  type ControllerStyleMeshEdgesVertexAttributeResponse,
} from "vease/vease_typed_schemas.js";
import { defineTypedEventHandler } from "@ogw_server/utils/typed_handler";
import { dispatchCommand } from "@vease_server/utils/command_bus";

export default defineTypedEventHandler(
  schemas.api.controller.style.mesh.edges.vertex.attribute,
  async (params) => {
    const response = await dispatchCommand<
      ControllerStyleMeshEdgesVertexAttributeResponse["response"]
    >("style/mesh/edges/vertex/attribute", params);
    return { statusCode: 200, response };
  },
);
