// Local imports
import schemas, {
  type ControllerStyleMeshPolygonsColoringResponse,
} from "vease/vease_typed_schemas.js";
import { defineTypedEventHandler } from "@ogw_server/utils/typed_handler";
import { dispatchCommand } from "@vease_server/utils/command_bus";

export default defineTypedEventHandler(
  schemas.api.controller.style.mesh.polygons.coloring,
  async (params) => {
    const response = await dispatchCommand<ControllerStyleMeshPolygonsColoringResponse["response"]>(
      "style/mesh/polygons/coloring",
      params,
    );
    return { statusCode: 200, response };
  },
);
