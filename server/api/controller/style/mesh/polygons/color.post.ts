// Local imports
import schemas, {
  type ControllerStyleMeshPolygonsColorResponse,
} from "vease/vease_typed_schemas.js";
import { defineTypedEventHandler } from "@ogw_server/utils/typed_handler";
import { dispatchCommand } from "@vease_server/utils/command_bus";

export default defineTypedEventHandler(
  schemas.api.controller.style.mesh.polygons.color,
  async (params) => {
    const response = await dispatchCommand<ControllerStyleMeshPolygonsColorResponse["response"]>(
      "style/mesh/polygons/color",
      params,
    );
    return { statusCode: 200, response };
  },
);
