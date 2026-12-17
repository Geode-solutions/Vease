import { beforeEach, describe, expect, test, vi } from "vitest";
import { harmonizeCrs, importOnce } from "@ogw_front/utils/import_workflow";
import { VeaseExtensionAPI } from "@vease/utils/extension_api";
import { setupActivePinia } from "@vease_tests/utils";
import { useCrsStore } from "@ogw_front/stores/crs";

vi.setConfig({ testTimeout: 10_000 });

vi.mock(import("@ogw_front/utils/import_workflow"), () => ({
  importOnce: vi.fn<typeof importOnce>().mockResolvedValue("new-item-id"),
  harmonizeCrs: vi.fn<typeof harmonizeCrs>().mockResolvedValue(undefined),
}));

const projectCrs = { authority: "EPSG", code: "2154", name: "RGF93 v1 / Lambert-93" };

describe("the imports of the VeaseExtensionAPI object", () => {
  beforeEach(() => {
    setupActivePinia();
    vi.mocked(harmonizeCrs).mockClear();
    useCrsStore().setProjectCrs(projectCrs);
  });

  test("importItem imports the data once, then harmonizes it with the project crs", async () => {
    const item = { id: "item-1" };
    const id = await VeaseExtensionAPI.importItem(item);

    expect(importOnce).toHaveBeenCalledWith(item);
    expect(id).toBe("new-item-id");
    expect(harmonizeCrs).toHaveBeenCalledExactlyOnceWith(["new-item-id"], projectCrs);
  });

  test("importItems imports the items, then harmonizes them together", async () => {
    vi.mocked(importOnce).mockResolvedValueOnce("a").mockResolvedValueOnce("b");

    const ids = await VeaseExtensionAPI.importItems([{ id: "a" }, { id: "b" }]);

    expect(ids).toStrictEqual(["a", "b"]);
    expect(harmonizeCrs).toHaveBeenCalledExactlyOnceWith(["a", "b"], projectCrs);
  });

  test("importItems harmonizes what was imported when an item fails", async () => {
    vi.mocked(importOnce)
      .mockRejectedValueOnce(new Error("cannot import"))
      .mockResolvedValueOnce("b");

    await expect(VeaseExtensionAPI.importItems([{ id: "a" }, { id: "b" }])).rejects.toThrow(
      "cannot import",
    );

    expect(harmonizeCrs).toHaveBeenCalledExactlyOnceWith(["b"], projectCrs);
  });
});
