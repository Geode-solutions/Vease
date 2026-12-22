// Local imports
import schemas, {
  type ControllerStyleModelBlocksVertexAttributeResponse,
} from "vease/vease_typed_schemas.js";
import { defineTypedEventHandler } from "@ogw_server/utils/typed_handler";
import { dispatchCommand } from "@vease_server/utils/command_bus";

export default defineTypedEventHandler(
  schemas.api.controller.style.model.blocks.vertex.attribute,
  async (params) => {
    const response = await dispatchCommand<
      ControllerStyleModelBlocksVertexAttributeResponse["response"]
    >("style/model/blocks/vertex/attribute", params);
    return { statusCode: 200, response };
  },
);
