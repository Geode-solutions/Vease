// Local imports
import schemas, {
  type ControllerStyleModelBlocksPolyhedronAttributeResponse,
} from "vease/vease_typed_schemas.js";
import { defineTypedEventHandler } from "@ogw_server/utils/typed_handler";
import { dispatchCommand } from "@vease_server/utils/command_bus";

export default defineTypedEventHandler(
  schemas.api.controller.style.model.blocks.polyhedron.attribute,
  async (params) => {
    const response = await dispatchCommand<
      ControllerStyleModelBlocksPolyhedronAttributeResponse["response"]
    >("style/model/blocks/polyhedron/attribute", params);
    return { statusCode: 200, response };
  },
);
