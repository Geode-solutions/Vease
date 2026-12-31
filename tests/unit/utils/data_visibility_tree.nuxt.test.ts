import { type DataItem, useDataStore } from "@ogw_front/stores/data";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { getDataStyleStore } from "@vease/utils/external_stores";
import { setDataVisibility } from "@vease/utils/data_actions";
import { setupActivePinia } from "@vease_tests/utils";
import { useTreeviewStore } from "@ogw_front/stores/treeview";

vi.setConfig({ testTimeout: 10_000 });

vi.mock(import("@ogw_front/stores/data"), () => ({
  useDataStore: vi.fn<typeof useDataStore>(),
}));

vi.mock(import("@vease/utils/external_stores"), () => ({
  getDataStyleStore: vi.fn<typeof getDataStyleStore>(),
}));

const VIEWER = "viewer_1";
const ITEM: DataItem = {
  data_id: "data-1",
  geode_id: "geode-1",
  name: "surface",
  viewer_object_type: "mesh",
  geode_object_type: "PolygonalSurface3D",
  visible: false,
  created_at: "2026-10-09",
};

describe("tree row of a data shown again", () => {
  beforeEach(() => {
    setupActivePinia();
    /* oxlint-disable no-unsafe-type-assertion -- established pattern for mocking partial stores */
    vi.mocked(useDataStore).mockReturnValue({
      item: vi.fn<(id: string) => Promise<DataItem>>().mockResolvedValue(ITEM),
      updateItem: vi.fn<(id: string, changes: unknown) => Promise<void>>(),
    } as unknown as ReturnType<typeof useDataStore>);
    vi.mocked(getDataStyleStore).mockReturnValue({
      setVisibility: vi.fn<(id: string, visible: boolean) => Promise<void>>(),
    } as unknown as ReturnType<typeof getDataStyleStore>);
    /* oxlint-enable no-unsafe-type-assertion */
  });

  // A loading row cannot be hidden, focused or picked
  test("is not left loading", async () => {
    await setDataVisibility(ITEM.data_id, true, [VIEWER]);

    const [group] = useTreeviewStore(VIEWER).items;

    expect(group?.children).toMatchObject([{ id: ITEM.data_id, loading: false }]);
  });
});
