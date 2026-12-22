// Local imports
import schemas, {
  type ControllerStyleModelSurfacesPolygonAttributeResponse,
} from "vease/vease_typed_schemas.js";
import { defineTypedEventHandler } from "@ogw_server/utils/typed_handler";
import { dispatchCommand } from "@vease_server/utils/command_bus";

export default defineTypedEventHandler(
  schemas.api.controller.style.model.surfaces.polygon.attribute,
  async (params) => {
    const response = await dispatchCommand<
      ControllerStyleModelSurfacesPolygonAttributeResponse["response"]
    >("style/model/surfaces/polygon/attribute", params);
    return { statusCode: 200, response };
  },
);
