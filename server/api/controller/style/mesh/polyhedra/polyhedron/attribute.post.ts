// Local imports
import schemas, {
  type ControllerStyleMeshPolyhedraPolyhedronAttributeResponse,
} from "vease/vease_typed_schemas.js";
import { defineTypedEventHandler } from "@ogw_server/utils/typed_handler";
import { dispatchCommand } from "@vease_server/utils/command_bus";

export default defineTypedEventHandler(
  schemas.api.controller.style.mesh.polyhedra.polyhedron.attribute,
  async (params) => {
    const response = await dispatchCommand<
      ControllerStyleMeshPolyhedraPolyhedronAttributeResponse["response"]
    >("style/mesh/polyhedra/polyhedron/attribute", params);
    return { statusCode: 200, response };
  },
);
