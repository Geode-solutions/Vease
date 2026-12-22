// Local imports
import schemas, { type ControllerStyleModelPointsSizeResponse } from "vease/vease_typed_schemas.js";
import { defineTypedEventHandler } from "@ogw_server/utils/typed_handler";
import { dispatchCommand } from "@vease_server/utils/command_bus";

export default defineTypedEventHandler(
  schemas.api.controller.style.model.points.size,
  async (params) => {
    const response = await dispatchCommand<ControllerStyleModelPointsSizeResponse["response"]>(
      "style/model/points/size",
      params,
    );
    return { statusCode: 200, response };
  },
);
