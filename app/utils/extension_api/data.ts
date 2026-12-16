import { type DataItem, useDataStore } from "@ogw_front/stores/data";
import { modelComponentRelationsOf, modelComponentsOf } from "@ogw_internal/database/queries";
import type { ExtensionAPI } from "./contract";
import type { ModelComponentRecord } from "@ogw_internal/database/tables/model_components";
import type { ModelComponentRelationRecord } from "@ogw_internal/database/tables/model_components_relation";
import type { ModelId } from "@ogw_front/types/identifiers";
import { consola } from "consola";
import { dataDb } from "@ogw_internal/database/accessors";
import { deleteData } from "@vease/utils/data_actions";
import { importItem } from "@ogw_front/utils/import_workflow";
import { liveObservable } from "@ogw_front/utils/live_observable";

// The rows of a model, as long as the scope of the caller lives
function useModelRows<Row>(
  modelId: MaybeRefOrGetter<ModelId | undefined>,
  query: (id: ModelId) => Promise<Row[]>,
): Readonly<Ref<readonly Row[]>> {
  const rows = shallowRef<readonly Row[]>([]);
  watch(
    () => toValue(modelId),
    (id, _previousId, onCleanup) => {
      rows.value = [];
      if (id === undefined) {
        return;
      }
      const subscription = liveObservable(async () => {
        const found = await query(id);
        return found;
      }).subscribe({
        next: (found) => {
          rows.value = found;
        },
        error: (error: unknown) => {
          consola.error(`[ExtensionAPI] Failed to read the components of "${id}":`, error);
        },
      });
      onCleanup(() => {
        subscription.unsubscribe();
      });
    },
    { immediate: true },
  );
  return rows;
}

function createData(): ExtensionAPI["data"] {
  return {
    get items(): readonly DataItem[] {
      return readonly(useDataStore().items);
    },
    get: async (dataId): Promise<DataItem | undefined> => {
      const item = await dataDb().get(dataId);
      return item;
    },
    import: importItem,
    update: async (dataId, changes): Promise<void> => {
      await useDataStore().updateItem(dataId, changes);
    },
    remove: deleteData,
    components: (modelId): Readonly<Ref<readonly ModelComponentRecord[]>> =>
      useModelRows(modelId, async (id) => {
        const components = await modelComponentsOf(id).toArray();
        return components;
      }),
    relations: (modelId): Readonly<Ref<readonly ModelComponentRelationRecord[]>> =>
      useModelRows(modelId, async (id) => {
        const relations = await modelComponentRelationsOf(id).toArray();
        return relations;
      }),
  };
}

export { createData };
