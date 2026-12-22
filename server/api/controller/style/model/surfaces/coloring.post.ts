// Local imports
import schemas, {
  type ControllerStyleModelSurfacesColoringResponse,
} from "vease/vease_typed_schemas.js";
import { defineTypedEventHandler } from "@ogw_server/utils/typed_handler";
import { dispatchCommand } from "@vease_server/utils/command_bus";

export default defineTypedEventHandler(
  schemas.api.controller.style.model.surfaces.coloring,
  async (params) => {
    const response = await dispatchCommand<
      ControllerStyleModelSurfacesColoringResponse["response"]
    >("style/model/surfaces/coloring", params);
    return { statusCode: 200, response };
  },
);
