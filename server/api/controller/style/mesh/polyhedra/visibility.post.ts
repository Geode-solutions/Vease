// Local imports
import schemas, {
  type ControllerStyleMeshPolyhedraVisibilityResponse,
} from "vease/vease_typed_schemas.js";
import { defineTypedEventHandler } from "@ogw_server/utils/typed_handler";
import { dispatchCommand } from "@vease_server/utils/command_bus";

export default defineTypedEventHandler(
  schemas.api.controller.style.mesh.polyhedra.visibility,
  async (params) => {
    const response = await dispatchCommand<
      ControllerStyleMeshPolyhedraVisibilityResponse["response"]
    >("style/mesh/polyhedra/visibility", params);
    return { statusCode: 200, response };
  },
);
