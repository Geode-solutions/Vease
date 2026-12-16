// Local imports
import { type ExportKind, exportToFile } from "@vease_server/utils/controller_export";
import { defineTypedEventHandler } from "@ogw_server/utils/typed_handler";
import schemas from "vease/vease_typed_schemas.js";
import { viewerScope } from "@vease_server/utils/viewer_scope";

const SCREENSHOT: ExportKind = {
  command: "export-screenshot",
  label: "screenshot",
  formats: ["png", "jpg"],
  expected: ".png or .jpg",
};

export default defineTypedEventHandler(
  schemas.api.controller.export.screenshot,
  async ({ filePath, includeBackground, overwrite, viewerId }) => {
    await exportToFile(
      filePath,
      SCREENSHOT,
      { includeBackground, ...viewerScope({ viewerId }) },
      { overwrite },
    );
    return { statusCode: 200, response: { filePath } };
  },
);
