import { type DataItem, useDataStore } from "@ogw_front/stores/data";
import { describe, expect, test, vi } from "vitest";
import { expectRouteResponse, fakeDataId } from "@vease_tests/utils/route_response";
import { controllerHandlers } from "@vease/utils/controller/index";

vi.setConfig({ testTimeout: 10_000 });

vi.mock(import("@ogw_front/stores/data"), () => ({
  useDataStore: vi.fn<typeof useDataStore>(),
}));

const ITEMS: DataItem[] = [
  {
    data_id: fakeDataId("mesh-1"),
    geode_id: "geode-1",
    name: "surface",
    viewer_object_type: "mesh",
    geode_object_type: "PolygonalSurface3D",
    visible: true,
    created_at: "2026-10-08",
  },
  {
    data_id: fakeDataId("model-1"),
    geode_id: "geode-2",
    name: "brep",
    viewer_object_type: "model",
    geode_object_type: "BRep",
    visible: false,
    created_at: "2026-10-08",
    is_viewable: true,
  },
];

describe("the list-data controller handler", () => {
  test("returns the loaded data summary", async () => {
    /* oxlint-disable no-unsafe-type-assertion -- established pattern for mocking a partial store */
    vi.mocked(useDataStore).mockReturnValue({
      allItems: vi.fn<() => Promise<DataItem[]>>().mockResolvedValue(ITEMS),
    } as unknown as ReturnType<typeof useDataStore>);
    /* oxlint-enable no-unsafe-type-assertion */

    const list = await controllerHandlers["list-data"]?.({});

    expect(list).toStrictEqual({
      data: [
        {
          id: fakeDataId("mesh-1"),
          name: "surface",
          geode_object_type: "PolygonalSurface3D",
          viewer_object_type: "mesh",
          visible: true,
        },
        {
          id: fakeDataId("model-1"),
          name: "brep",
          geode_object_type: "BRep",
          viewer_object_type: "model",
          visible: false,
        },
      ],
    });

    expectRouteResponse("data/list", list);
  });
});
