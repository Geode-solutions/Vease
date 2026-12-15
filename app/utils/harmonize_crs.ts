// Third party imports
import { consola } from "consola";

// Local imports
import type { CRS } from "@geode/opengeodeweb-back/schema_types";
import type { DataId } from "@geode/opengeodeweb-microservice/schema_types";
import { useProjectCrs } from "@ogw_front/composables/project_crs";

// As for imported files, a failure is only logged: the import outcome does not depend on it.
// The project CRS is the one read before the import, as the project follows the data as they land
async function harmonizeCrs(ids: DataId[], projectCrs: CRS | undefined): Promise<void> {
  try {
    await useProjectCrs().harmonizeImportedCrs(ids, projectCrs);
  } catch (error) {
    consola.error("CRS harmonization failed:", error);
  }
}

export { harmonizeCrs };
