// Local imports
import { type ExportKind, exportToFile } from "@vease_server/utils/controller_export";
import { defineTypedEventHandler } from "@ogw_server/utils/typed_handler";
import schemas from "vease/vease_typed_schemas.js";

const PROJECT: ExportKind = {
  command: "export-project",
  label: "project",
  formats: ["vease"],
  expected: ".vease",
};

export default defineTypedEventHandler(
  schemas.api.controller.export.project,
  async ({ filePath, overwrite }) => {
    await exportToFile(filePath, PROJECT, {}, { overwrite });
    return { statusCode: 200, response: { filePath } };
  },
);
