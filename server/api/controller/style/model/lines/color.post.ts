// Local imports
import schemas, { type ControllerStyleModelLinesColorResponse } from "vease/vease_typed_schemas.js";
import { defineTypedEventHandler } from "@ogw_server/utils/typed_handler";
import { dispatchCommand } from "@vease_server/utils/command_bus";

export default defineTypedEventHandler(
  schemas.api.controller.style.model.lines.color,
  async (params) => {
    const response = await dispatchCommand<ControllerStyleModelLinesColorResponse["response"]>(
      "style/model/lines/color",
      params,
    );
    return { statusCode: 200, response };
  },
);
