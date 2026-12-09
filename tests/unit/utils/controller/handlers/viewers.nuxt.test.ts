import { beforeEach, describe, expect, test, vi } from "vitest";
import { controllerHandlers } from "@vease/utils/controller/index";
import { setupActivePinia } from "@vease_tests/utils";
import { useViewersStore } from "@ogw_front/stores/viewers";

vi.setConfig({ testTimeout: 10_000 });

const MAX_VIEWERS = 4;

describe("the viewer management controller handlers", () => {
  beforeEach(() => {
    setupActivePinia();
    const viewersStore = useViewersStore();
    viewersStore.viewers = [
      { id: "viewer_1", name: "Viewer 1", view_id: "view_1" },
      { id: "viewer_2", name: "Viewer 2", view_id: "view_2" },
    ];
    viewersStore.links = [{ id: "link_1", viewerIds: ["viewer_1", "viewer_2"] }];
  });

  test("list-viewers reports the viewers and their links", async () => {
    const list = await controllerHandlers["list-viewers"]?.({});

    expect(list).toStrictEqual({
      viewers: [
        { id: "viewer_1", name: "Viewer 1" },
        { id: "viewer_2", name: "Viewer 2" },
      ],
      links: [["viewer_1", "viewer_2"]],
      maxViewers: MAX_VIEWERS,
    });
  });

  test("create-viewer duplicates the first viewer, linked when synced", async () => {
    const createViewer = vi.spyOn(useViewersStore(), "createViewer").mockResolvedValue("viewer_3");

    const result = await controllerHandlers["create-viewer"]?.({ synced: true });

    expect(createViewer).toHaveBeenCalledWith("duplicate_linked", "viewer_1");
    expect(result).toMatchObject({ id: "viewer_3" });
  });

  test("create-viewer rethrows the store error", async () => {
    vi.spyOn(useViewersStore(), "createViewer").mockRejectedValue(
      new Error("A project shows at most 4 viewers"),
    );

    await expect(controllerHandlers["create-viewer"]?.({})).rejects.toThrow(
      "A project shows at most 4 viewers",
    );
  });

  test("close-viewer rejects an unknown viewer", async () => {
    const closeViewer = vi.spyOn(useViewersStore(), "closeViewer").mockResolvedValue();

    await expect(controllerHandlers["close-viewer"]?.({ viewerId: "viewer_9" })).rejects.toThrow(
      'Unknown viewer "viewer_9"',
    );
    expect(closeViewer).not.toHaveBeenCalled();
  });

  test("sync-viewers toggles a pair only when its state differs", async () => {
    const toggleSync = vi.spyOn(useViewersStore(), "toggleSync").mockResolvedValue();
    const viewerIds = ["viewer_1", "viewer_2"];

    await controllerHandlers["sync-viewers"]?.({ synced: true, viewerIds });

    expect(toggleSync).not.toHaveBeenCalled();

    useViewersStore().links = [];
    await controllerHandlers["sync-viewers"]?.({ synced: true, viewerIds });

    // oxlint-disable-next-line vitest/prefer-called-once -- conflicts with prefer-called-times
    expect(toggleSync).toHaveBeenCalledTimes(1);
  });

  test("sync-viewers without ids syncs every camera", async () => {
    const syncEveryCamera = vi.spyOn(useViewersStore(), "syncEveryCamera").mockResolvedValue();

    await controllerHandlers["sync-viewers"]?.({ synced: false });

    expect(syncEveryCamera).toHaveBeenCalledWith(false);
  });

  test("set-viewer-count sets the layout count", async () => {
    const setViewerCount = vi.spyOn(useViewersStore(), "setViewerCount").mockResolvedValue();

    await controllerHandlers["set-viewer-count"]?.({ count: 3 });

    expect(setViewerCount).toHaveBeenCalledWith(3);
  });
});
