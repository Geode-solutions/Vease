// Local imports
import schemas, {
  type ControllerStyleModelCornersColoringResponse,
} from "vease/vease_typed_schemas.js";
import { defineTypedEventHandler } from "@ogw_server/utils/typed_handler";
import { dispatchCommand } from "@vease_server/utils/command_bus";

export default defineTypedEventHandler(
  schemas.api.controller.style.model.corners.coloring,
  async (params) => {
    const response = await dispatchCommand<ControllerStyleModelCornersColoringResponse["response"]>(
      "style/model/corners/coloring",
      params,
    );
    return { statusCode: 200, response };
  },
);
