// Local imports
import schemas, { type ControllerStyleImageOpacityResponse } from "vease/vease_typed_schemas.js";
import { defineTypedEventHandler } from "@ogw_server/utils/typed_handler";
import { dispatchCommand } from "@vease_server/utils/command_bus";

export default defineTypedEventHandler(
  schemas.api.controller.style.image.opacity,
  async (params) => {
    const response = await dispatchCommand<ControllerStyleImageOpacityResponse["response"]>(
      "style/image/opacity",
      params,
    );
    return { statusCode: 200, response };
  },
);
