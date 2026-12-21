// Local imports
import schemas, {
  type ControllerStyleModelCornersColorResponse,
} from "vease/vease_typed_schemas.js";
import { defineTypedEventHandler } from "@ogw_server/utils/typed_handler";
import { dispatchCommand } from "@vease_server/utils/command_bus";

export default defineTypedEventHandler(
  schemas.api.controller.style.model.corners.color,
  async (params) => {
    const response = await dispatchCommand<ControllerStyleModelCornersColorResponse["response"]>(
      "style/model/corners/color",
      params,
    );
    return { statusCode: 200, response };
  },
);
