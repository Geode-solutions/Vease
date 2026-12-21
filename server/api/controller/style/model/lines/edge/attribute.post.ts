// Local imports
import schemas, {
  type ControllerStyleModelLinesEdgeAttributeResponse,
} from "vease/vease_typed_schemas.js";
import { defineTypedEventHandler } from "@ogw_server/utils/typed_handler";
import { dispatchCommand } from "@vease_server/utils/command_bus";

export default defineTypedEventHandler(
  schemas.api.controller.style.model.lines.edge.attribute,
  async (params) => {
    const response = await dispatchCommand<
      ControllerStyleModelLinesEdgeAttributeResponse["response"]
    >("style/model/lines/edge/attribute", params);
    return { statusCode: 200, response };
  },
);
