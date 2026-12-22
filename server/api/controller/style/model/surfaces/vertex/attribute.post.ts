// Local imports
import schemas, {
  type ControllerStyleModelSurfacesVertexAttributeResponse,
} from "vease/vease_typed_schemas.js";
import { defineTypedEventHandler } from "@ogw_server/utils/typed_handler";
import { dispatchCommand } from "@vease_server/utils/command_bus";

export default defineTypedEventHandler(
  schemas.api.controller.style.model.surfaces.vertex.attribute,
  async (params) => {
    const response = await dispatchCommand<
      ControllerStyleModelSurfacesVertexAttributeResponse["response"]
    >("style/model/surfaces/vertex/attribute", params);
    return { statusCode: 200, response };
  },
);
