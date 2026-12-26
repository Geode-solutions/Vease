import { type DataItem, useDataStore } from "@ogw_front/stores/data";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { deleteData, renameData, setDataVisibility } from "@vease/utils/data_actions";
import { getDataStyleStore } from "@vease/utils/external_stores";
import { setupActivePinia } from "@vease_tests/utils";
import { useTreeviewStore } from "@ogw_front/stores/treeview";
import { useViewersStore } from "@ogw_front/stores/viewers";

vi.setConfig({ testTimeout: 10_000 });

vi.mock(import("@ogw_front/stores/data"), () => ({
  useDataStore: vi.fn<typeof useDataStore>(),
}));

vi.mock(import("@ogw_front/stores/treeview"), () => ({
  useTreeviewStore: vi.fn<typeof useTreeviewStore>(),
}));

vi.mock(import("@vease/utils/external_stores"), () => ({
  getDataStyleStore: vi.fn<typeof getDataStyleStore>(),
}));

const ID = "data-1";
const ITEM: DataItem = {
  data_id: ID,
  geode_id: "geode-1",
  name: "surface",
  viewer_object_type: "mesh",
  geode_object_type: "PolygonalSurface3D",
  visible: true,
  created_at: "2026-10-09",
};
const calls: string[] = [];

const dataStore = {
  deregisterObject: vi.fn<(id: string) => Promise<void>>(),
  deleteItem: vi.fn<(id: string) => Promise<void>>(),
  updateItem: vi.fn<(id: string, changes: unknown) => Promise<void>>(),
  item: vi.fn<(id: string) => Promise<DataItem>>(),
};
const dataStyleStore = { setVisibility: vi.fn<(id: string, visible: boolean) => Promise<void>>() };
const LISTED = [{ children: [{ id: ID }] }];
const treeviewStore = {
  items: LISTED,
  addItem: vi.fn<(...args: string[]) => void>(),
  removeItem: vi.fn<(id: string) => void>(),
  renameItem: vi.fn<(id: string, name: string) => void>(),
  untilLoaded: vi.fn<(id: string, importing: Promise<unknown>) => Promise<unknown>>(),
};

describe("data actions", () => {
  beforeEach(() => {
    setupActivePinia();
    // The data is shown in two viewers, a third one does not show it
    useViewersStore().contents = { viewer_1: [ID], viewer_2: [ID, "data-2"], viewer_3: [] };
    vi.clearAllMocks();
    calls.length = 0;
    treeviewStore.items = LISTED;
    dataStore.deregisterObject.mockImplementation(async () => {
      calls.push("deregisterObject");
      await Promise.resolve();
    });
    dataStore.deleteItem.mockImplementation(async () => {
      calls.push("deleteItem");
      await Promise.resolve();
    });
    dataStore.updateItem.mockImplementation(async () => {
      calls.push("updateItem");
      await Promise.resolve();
    });
    treeviewStore.removeItem.mockImplementation(() => {
      calls.push("treeview.removeItem");
      treeviewStore.items = [];
    });
    treeviewStore.renameItem.mockImplementation(() => {
      calls.push("treeview.renameItem");
    });
    treeviewStore.addItem.mockImplementation(() => {
      calls.push("treeview.addItem");
    });
    dataStyleStore.setVisibility.mockImplementation(async () => {
      calls.push("dataStyle.setVisibility");
      await Promise.resolve();
    });
    dataStore.item.mockResolvedValue(ITEM);
    /* oxlint-disable no-unsafe-type-assertion -- established pattern for mocking partial stores */
    vi.mocked(useDataStore).mockReturnValue(
      dataStore as unknown as ReturnType<typeof useDataStore>,
    );
    vi.mocked(useTreeviewStore).mockReturnValue(
      treeviewStore as unknown as ReturnType<typeof useTreeviewStore>,
    );
    vi.mocked(getDataStyleStore).mockReturnValue(
      dataStyleStore as unknown as ReturnType<typeof getDataStyleStore>,
    );
    /* oxlint-enable no-unsafe-type-assertion */
  });

  test("deletes the data, then drops it from the viewers that show it", async () => {
    const viewersStore = useViewersStore();
    vi.spyOn(viewersStore, "removeData").mockImplementation(async () => {
      calls.push("viewers.removeData");
      await Promise.resolve();
    });

    await deleteData(ID);

    expect(calls).toStrictEqual(["deregisterObject", "deleteItem", "viewers.removeData"]);
    expect(viewersStore.removeData).toHaveBeenCalledWith(ID);
  });

  test("renames in the store and the tree", async () => {
    await renameData(ID, "renamed");

    expect(dataStore.updateItem).toHaveBeenCalledWith(ID, { name: "renamed" });
    expect(treeviewStore.renameItem).toHaveBeenCalledWith(ID, "renamed");
    expect(calls).toStrictEqual(["updateItem", "treeview.renameItem", "treeview.renameItem"]);
  });

  test("hiding updates the flag, the style and removes the data from the tree", async () => {
    await setDataVisibility(ID, false);

    expect(dataStyleStore.setVisibility).toHaveBeenCalledWith(ID, false);
    expect(dataStore.updateItem).toHaveBeenCalledWith(ID, { visible: false });
    expect(treeviewStore.removeItem).toHaveBeenCalledWith(ID);
    expect(treeviewStore.addItem).not.toHaveBeenCalled();
  });

  test("showing hidden data adds it back to the tree", async () => {
    dataStore.item.mockResolvedValue({ ...ITEM, visible: false });
    treeviewStore.items = [];

    await setDataVisibility(ID, true);

    expect(dataStyleStore.setVisibility).toHaveBeenCalledWith(ID, true);
    expect(dataStore.updateItem).toHaveBeenCalledWith(ID, { visible: true });
    expect(treeviewStore.addItem).toHaveBeenCalledWith(
      ITEM.geode_object_type,
      ITEM.name,
      ID,
      ITEM.geode_id,
      ITEM.viewer_object_type,
    );
  });

  test("hiding in one viewer leaves the others and the shared flag alone", async () => {
    const otherTreeview = { ...treeviewStore, removeItem: vi.fn<(id: string) => void>() };
    const treeviews: Record<string, typeof treeviewStore> = {
      viewer_1: otherTreeview,
      viewer_2: treeviewStore,
    };
    vi.mocked(useTreeviewStore).mockImplementation(
      // oxlint-disable-next-line no-unsafe-type-assertion -- established pattern for mocking partial stores
      (viewerId) => treeviews[viewerId] as unknown as ReturnType<typeof useTreeviewStore>,
    );

    await setDataVisibility(ID, false, ["viewer_2"]);

    expect(getDataStyleStore).toHaveBeenCalledExactlyOnceWith("viewer_2");
    expect(treeviewStore.removeItem).toHaveBeenCalledWith(ID);
    expect(otherTreeview.removeItem).not.toHaveBeenCalled();
    expect(dataStore.updateItem).not.toHaveBeenCalled();
  });

  test("showing visible data only reapplies the style, without adding it twice to the tree", async () => {
    await setDataVisibility(ID, true);

    expect(calls).toStrictEqual(["dataStyle.setVisibility", "dataStyle.setVisibility"]);
  });
});
