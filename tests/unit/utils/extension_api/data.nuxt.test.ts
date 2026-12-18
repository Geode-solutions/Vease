// Third party imports
import { beforeEach, describe, expect, test, vi } from "vitest";
import { effectScope, ref } from "vue";
import { modelComponentsDb, modelComponentsRelationDb } from "@ogw_internal/database/accessors";
import type { ModelComponentRecord } from "@ogw_internal/database/tables/model_components";
import type { ModelComponentRelationRecord } from "@ogw_internal/database/tables/model_components_relation";
import { useDataStore } from "@ogw_front/stores/data";
import { useViewersStore } from "@ogw_front/stores/viewers";

// Local imports
import { assertDefined, setupActivePinia } from "@vease_tests/utils";
import { ITEM } from "@vease_tests/utils/extension_api_harness";
import { createData } from "@vease/utils/extension_api/data";
import { deleteData } from "@vease/utils/data_actions";

const SURFACE: ModelComponentRecord = {
  data_id: "model-1",
  geode_id: "surface-1",
  type: "Surface",
  block_id: 1,
  name: "Top",
  is_active: true,
};
const BLOCK: ModelComponentRecord = {
  ...SURFACE,
  data_id: "model-2",
  geode_id: "block-1",
  type: "Block",
};
const RELATION: ModelComponentRelationRecord = {
  data_id: "model-1",
  parent: "block-1",
  child: "surface-1",
  type: "boundary",
};

vi.setConfig({ testTimeout: 10_000 });

vi.mock(import("@vease/utils/data_actions"), () => ({
  deleteData: vi.fn<typeof deleteData>(),
  renameData: vi.fn<() => Promise<void>>(),
  setDataVisibility: vi.fn<() => Promise<void>>(),
}));

describe("extension api data", () => {
  beforeEach(async () => {
    setupActivePinia();
    await useDataStore().clear();
    await modelComponentsDb().clear();
    await modelComponentsRelationDb().clear();
  });

  test("items follows the data store", async () => {
    const data = createData();

    expect(data.items).toStrictEqual([]);

    await useDataStore().addItem(ITEM);

    await vi.waitFor(() => {
      expect(data.items.map(({ data_id }) => data_id)).toStrictEqual([ITEM.data_id]);
    });
  });

  test("items cannot be changed", async () => {
    const warn = vi.spyOn(console, "warn").mockReturnValue(undefined);
    const dataStore = useDataStore();
    await dataStore.addItem(ITEM);
    await vi.waitFor(() => {
      expect(createData().items).toHaveLength(1);
    });
    const { items } = createData();
    Reflect.set(assertDefined(items[0]), "name", "changed");
    Reflect.set(items, "length", 0);

    expect(dataStore.items).toHaveLength(1);
    expect(dataStore.items[0]?.name).toBe(ITEM.name);
    expect(warn).toHaveBeenCalledTimes(2);
  });

  test("get reads a data, undefined when it is missing", async () => {
    await useDataStore().addItem(ITEM);
    const data = createData();

    await expect(data.get(ITEM.data_id)).resolves.toMatchObject({ name: ITEM.name });
    await expect(data.get("missing")).resolves.toBeUndefined();
  });

  test("import accepts a back-end response and a data item", async () => {
    const data = createData();
    const { data_id: id, ...rest } = { ...ITEM, is_viewable: false };

    await expect(data.import({ ...rest, id })).resolves.toBe(id);
    await expect(data.import({ ...rest, data_id: "data-2" })).resolves.toBe("data-2");
    await expect(data.get(id)).resolves.toMatchObject({ data_id: id, name: ITEM.name });
    await expect(data.get("data-2")).resolves.toMatchObject({ data_id: "data-2" });
  });

  // The tool that asks for a data and the back event of its creation both import it
  test("a data imported twice is added once to the viewers", async () => {
    const addData = vi.spyOn(useViewersStore(), "addData").mockResolvedValue(undefined);
    const data = createData();
    const item = { ...ITEM, is_viewable: false };
    await Promise.all([data.import(item), data.import(item)]);
    await data.import(item);

    expect(addData).toHaveBeenCalledExactlyOnceWith(ITEM.data_id);
  });

  test("update changes the fields of a data, its own ones included", async () => {
    await useDataStore().addItem(ITEM);
    const data = createData();
    await data.update(ITEM.data_id, { name: "renamed", is_aoi: true });

    await expect(data.get(ITEM.data_id)).resolves.toMatchObject({ name: "renamed", is_aoi: true });
  });

  test("remove deletes the data everywhere", async () => {
    await createData().remove(ITEM.data_id);

    expect(deleteData).toHaveBeenCalledExactlyOnceWith(ITEM.data_id);
  });

  test("components follow the model id and the database", async () => {
    await modelComponentsDb().bulkPut([SURFACE, BLOCK]);
    const modelId = ref<string | undefined>(undefined);
    const scope = effectScope();
    const components = scope.run(() => createData().components(modelId));

    expect(components?.value).toStrictEqual([]);

    modelId.value = "model-1";
    await vi.waitFor(() => {
      expect(components?.value).toStrictEqual([SURFACE]);
    });
    modelId.value = "model-2";
    await vi.waitFor(() => {
      expect(components?.value).toStrictEqual([BLOCK]);
    });
    await modelComponentsDb().put({ ...BLOCK, name: "Renamed" });
    await vi.waitFor(() => {
      expect(components?.value[0]?.name).toBe("Renamed");
    });
    modelId.value = undefined;
    await vi.waitFor(() => {
      expect(components?.value).toStrictEqual([]);
    });
    scope.stop();
  });

  test("relations follow the model id", async () => {
    await modelComponentsRelationDb().put(RELATION);
    const modelId = ref<string | undefined>("model-1");
    const scope = effectScope();
    const relations = scope.run(() => createData().relations(() => modelId.value));
    await vi.waitFor(() => {
      expect(relations?.value).toStrictEqual([RELATION]);
    });
    modelId.value = undefined;
    await vi.waitFor(() => {
      expect(relations?.value).toStrictEqual([]);
    });
    scope.stop();
  });

  test("a disposed scope stops its query", async () => {
    const data = createData();
    const scope = effectScope();
    const stopped = scope.run(() => data.components("model-1"));
    const witnessScope = effectScope();
    const witness = witnessScope.run(() => data.components("model-1"));
    scope.stop();
    await modelComponentsDb().put(SURFACE);
    await vi.waitFor(() => {
      expect(witness?.value).toStrictEqual([SURFACE]);
    });

    expect(stopped?.value).toStrictEqual([]);

    witnessScope.stop();
  });
});
