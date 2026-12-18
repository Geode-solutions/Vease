// Third party imports
import { beforeEach, describe, expect, test, vi } from "vitest";
import { harmonizeCrs, importOnce } from "@ogw_front/utils/import_workflow";
import { useCrsStore } from "@ogw_front/stores/crs";

// Local imports
import { ITEM } from "@vease_tests/utils/extension_api_harness";
import { createData } from "@vease/utils/extension_api/data";
import { setupActivePinia } from "@vease_tests/utils";

vi.setConfig({ testTimeout: 10_000 });

vi.mock(import("@ogw_front/utils/import_workflow"), () => ({
  importOnce: vi.fn<typeof importOnce>().mockResolvedValue("new-item-id"),
  harmonizeCrs: vi.fn<typeof harmonizeCrs>().mockResolvedValue(undefined),
}));

const PROJECT_CRS = { authority: "EPSG", code: "2154", name: "RGF93 v1 / Lambert-93" };
const DATA_CRS = { authority: "EPSG", code: "4326", name: "WGS 84" };

describe("the imports of the extension api", () => {
  beforeEach(() => {
    setupActivePinia();
    vi.mocked(harmonizeCrs).mockClear();
    useCrsStore().setProjectCrs(PROJECT_CRS);
  });

  test("import adds the data once, then harmonizes it with the project crs", async () => {
    const id = await createData().import(ITEM);

    expect(importOnce).toHaveBeenCalledWith(ITEM);
    expect(id).toBe("new-item-id");
    expect(harmonizeCrs).toHaveBeenCalledExactlyOnceWith(["new-item-id"], PROJECT_CRS);
  });

  test("import harmonizes with the crs the project had before the data landed", async () => {
    vi.mocked(importOnce).mockImplementationOnce(async () => {
      useCrsStore().setProjectCrs(DATA_CRS);
      const dataId = await Promise.resolve("new-item-id");
      return dataId;
    });

    await createData().import(ITEM);

    expect(harmonizeCrs).toHaveBeenCalledExactlyOnceWith(["new-item-id"], PROJECT_CRS);
  });
});
