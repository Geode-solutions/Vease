// Local imports
import { defineTypedEventHandler } from "@ogw_server/utils/typed_handler";
import package_json from "~~/package.json" with { type: "json" };
import schemas from "vease/vease_typed_schemas.js";

// The release sets package.json's version before building: scripts check it matches theirs
export default defineTypedEventHandler(schemas.api.controller.version, () => ({
  statusCode: 200,
  response: { version: package_json.version },
}));
