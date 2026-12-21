// Local imports
import schemas, {
  type ControllerStyleModelLinesVisibilityResponse,
} from "vease/vease_typed_schemas.js";
import { defineTypedEventHandler } from "@ogw_server/utils/typed_handler";
import { dispatchCommand } from "@vease_server/utils/command_bus";

export default defineTypedEventHandler(
  schemas.api.controller.style.model.lines.visibility,
  async (params) => {
    const response = await dispatchCommand<ControllerStyleModelLinesVisibilityResponse["response"]>(
      "style/model/lines/visibility",
      params,
    );
    return { statusCode: 200, response };
  },
);
