// Local imports
import { harmonizeCrs, importOnce } from "@ogw_front/utils/import_workflow.js";
import type { DataId } from "@geode/opengeodeweb-microservice/schema_types";
import type { ImportedItem } from "@vease/utils/extension_api/contract";
import { useCrsStore } from "@ogw_front/stores/crs";

// The data is added to every viewer, once even if a tool and a back event both import it
async function importItem(item: ImportedItem): Promise<DataId> {
  // Read before the import, as the project follows the data as they land
  const { projectCrs } = useCrsStore();
  const dataId = await importOnce(item);
  // Conversions can be long: the extension is not kept waiting, the snackbars report the outcome
  void harmonizeCrs([dataId], projectCrs);
  return dataId;
}

export { importItem };
