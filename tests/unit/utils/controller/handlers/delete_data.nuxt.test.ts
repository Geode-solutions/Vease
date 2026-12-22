import { type DataItem, useDataStore } from "@ogw_front/stores/data";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { expectRouteResponse, fakeDataId } from "@vease_tests/utils/route_response";
import { deleteData } from "@vease/utils/data_actions";
import { renderEveryViewer } from "@ogw_front/utils/render_every_viewer";
import { runControllerCommand } from "@vease_tests/utils/controller_command";

vi.setConfig({ testTimeout: 10_000 });

vi.mock(import("@ogw_front/stores/data"), () => ({
  useDataStore: vi.fn<typeof useDataStore>(),
}));

vi.mock(import("@ogw_front/utils/render_every_viewer"), () => ({
  renderEveryViewer: vi.fn<typeof renderEveryViewer>(),
}));

vi.mock(import("@vease/utils/data_actions"), () => ({
  deleteData: vi.fn<typeof deleteData>(),
}));

const ITEM: DataItem = {
  data_id: fakeDataId("mesh-1"),
  geode_id: "geode-1",
  name: "surface",
  viewer_object_type: "mesh",
  geode_object_type: "PolygonalSurface3D",
  visible: true,
  created_at: "2026-10-08",
};

const OTHER_ID = fakeDataId("mesh-2");
const UNKNOWN_ID = fakeDataId("unknown");
const ONCE = 1;

const dataStore = { item: vi.fn<(id: string) => Promise<DataItem>>() };

describe("the delete-data controller handler", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    /* oxlint-disable no-unsafe-type-assertion -- established pattern for mocking partial stores */
    vi.mocked(useDataStore).mockReturnValue(
      dataStore as unknown as ReturnType<typeof useDataStore>,
    );
    /* oxlint-enable no-unsafe-type-assertion */
    dataStore.item.mockResolvedValue(ITEM);
  });

  test("deletes every listed data and renders once", async () => {
    const deleted = await runControllerCommand("delete-data", { ids: [ITEM.data_id, OTHER_ID] });

    expect(deleted).toStrictEqual({ ids: [ITEM.data_id, OTHER_ID] });

    expectRouteResponse("data/delete", deleted);

    expect(deleteData).toHaveBeenCalledWith(ITEM.data_id);
    expect(deleteData).toHaveBeenCalledWith(OTHER_ID);
    expect(renderEveryViewer).toHaveBeenCalledTimes(ONCE);
  });

  test("reports the unknown ids and deletes the others", async () => {
    dataStore.item
      .mockResolvedValueOnce(ITEM)
      .mockRejectedValueOnce(new Error(`Item not found: ${UNKNOWN_ID}`));

    const deleted = await runControllerCommand("delete-data", { ids: [ITEM.data_id, UNKNOWN_ID] });

    expect(deleted).toStrictEqual({
      ids: [ITEM.data_id],
      failed: [
        {
          id: UNKNOWN_ID,
          error: `No data with id "${UNKNOWN_ID}"; read vease://data for the loaded data`,
        },
      ],
    });

    expectRouteResponse("data/delete", deleted);

    expect(deleteData).toHaveBeenCalledTimes(ONCE);
  });

  test("rejects an unknown id", async () => {
    dataStore.item.mockRejectedValue(new Error("Item not found: nope"));

    await expect(runControllerCommand("delete-data", { ids: ["nope"] })).rejects.toThrow(
      'No data with id "nope"',
    );
    expect(deleteData).not.toHaveBeenCalled();
  });
});
