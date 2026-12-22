// Local imports
import schemas, {
  type ControllerStyleModelSurfacesVisibilityResponse,
} from "vease/vease_typed_schemas.js";
import { defineTypedEventHandler } from "@ogw_server/utils/typed_handler";
import { dispatchCommand } from "@vease_server/utils/command_bus";

export default defineTypedEventHandler(
  schemas.api.controller.style.model.surfaces.visibility,
  async (params) => {
    const response = await dispatchCommand<
      ControllerStyleModelSurfacesVisibilityResponse["response"]
    >("style/model/surfaces/visibility", params);
    return { statusCode: 200, response };
  },
);
