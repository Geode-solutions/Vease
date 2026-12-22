// Local imports
import schemas, {
  type ControllerStyleModelCornersVisibilityResponse,
} from "vease/vease_typed_schemas.js";
import { defineTypedEventHandler } from "@ogw_server/utils/typed_handler";
import { dispatchCommand } from "@vease_server/utils/command_bus";

export default defineTypedEventHandler(
  schemas.api.controller.style.model.corners.visibility,
  async (params) => {
    const response = await dispatchCommand<
      ControllerStyleModelCornersVisibilityResponse["response"]
    >("style/model/corners/visibility", params);
    return { statusCode: 200, response };
  },
);
