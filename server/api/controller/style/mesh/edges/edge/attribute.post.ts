// Local imports
import schemas, {
  type ControllerStyleMeshEdgesEdgeAttributeResponse,
} from "vease/vease_typed_schemas.js";
import { defineTypedEventHandler } from "@ogw_server/utils/typed_handler";
import { dispatchCommand } from "@vease_server/utils/command_bus";

export default defineTypedEventHandler(
  schemas.api.controller.style.mesh.edges.edge.attribute,
  async (params) => {
    const response = await dispatchCommand<
      ControllerStyleMeshEdgesEdgeAttributeResponse["response"]
    >("style/mesh/edges/edge/attribute", params);
    return { statusCode: 200, response };
  },
);
