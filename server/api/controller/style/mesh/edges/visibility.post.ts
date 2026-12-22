// Local imports
import schemas, {
  type ControllerStyleMeshEdgesVisibilityResponse,
} from "vease/vease_typed_schemas.js";
import { defineTypedEventHandler } from "@ogw_server/utils/typed_handler";
import { dispatchCommand } from "@vease_server/utils/command_bus";

export default defineTypedEventHandler(
  schemas.api.controller.style.mesh.edges.visibility,
  async (params) => {
    const response = await dispatchCommand<ControllerStyleMeshEdgesVisibilityResponse["response"]>(
      "style/mesh/edges/visibility",
      params,
    );
    return { statusCode: 200, response };
  },
);
