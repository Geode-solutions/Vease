// Local imports
import { harmonizeCrs, importOnce } from "@ogw_front/utils/import_workflow.js";
import type { DataId } from "@geode/opengeodeweb-microservice/schema_types";
import { useCrsStore } from "@ogw_front/stores/crs";

// The data is added to every viewer, once even if a tool and a back event both import it
async function importItem(item: unknown): Promise<DataId> {
  const { projectCrs } = useCrsStore();
  // oxlint-disable-next-line no-unsafe-type-assertion -- this is the trusted API boundary; extension-provided items are expected to match the data of the back-end.
  const dataId = await importOnce(item as Parameters<typeof importOnce>[0]);
  // Conversions can be long: the extension is not kept waiting, the snackbars report the outcome
  void harmonizeCrs([dataId], projectCrs);
  return dataId;
}

// Several items at once: data without CRS are assigned in one request, with one snackbar
async function importItems(items: readonly unknown[]): Promise<DataId[]> {
  const { projectCrs } = useCrsStore();
  const results = await Promise.allSettled(
    items.map(async (item) => {
      // oxlint-disable-next-line no-unsafe-type-assertion -- same trusted API boundary as importItem.
      const dataId = await importOnce(item as Parameters<typeof importOnce>[0]);
      return dataId;
    }),
  );
  const dataIds = results
    .filter((result) => result.status === "fulfilled")
    .map((result) => result.value);
  // A failing item does not prevent the others from being harmonized
  void harmonizeCrs(dataIds, projectCrs);
  const failure = results.find((result) => result.status === "rejected");
  if (failure !== undefined) {
    throw failure.reason;
  }
  return dataIds;
}

export { importItem, importItems };
