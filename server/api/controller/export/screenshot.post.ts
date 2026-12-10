// Local imports
import { type ExportKind, exportToFile } from "@vease_server/utils/controller_export";
import { defineTypedEventHandler } from "@ogw_server/utils/typed_handler";
import schemas from "vease/vease_typed_schemas.js";

const SCREENSHOT: ExportKind = {
  command: "export-screenshot",
  label: "screenshot",
  formats: ["png", "jpg"],
  expected: ".png or .jpg",
};

export default defineTypedEventHandler(
  schemas.api.controller.export.screenshot,
  async ({ filePath, includeBackground, overwrite }) => {
    await exportToFile(filePath, SCREENSHOT, { includeBackground }, { overwrite });
    return { statusCode: 200, response: { filePath } };
  },
);
