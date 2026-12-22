// Local imports
import schemas, { type ControllerStyleImageVisibilityResponse } from "vease/vease_typed_schemas.js";
import { defineTypedEventHandler } from "@ogw_server/utils/typed_handler";
import { dispatchCommand } from "@vease_server/utils/command_bus";

export default defineTypedEventHandler(
  schemas.api.controller.style.image.visibility,
  async (params) => {
    const response = await dispatchCommand<ControllerStyleImageVisibilityResponse["response"]>(
      "style/image/visibility",
      params,
    );
    return { statusCode: 200, response };
  },
);
