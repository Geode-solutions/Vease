import { beforeEach, describe, expect, test, vi } from "vitest";
import { controllerHandlers } from "@vease/utils/controller/index";
import { expectRouteResponse } from "@vease_tests/utils/route_response";
import { getHybridViewerStore } from "@vease/utils/external_stores";
import { setupActivePinia } from "@vease_tests/utils";
import { toErrorResponse } from "@ogw_shared/utils/error_response";
import { useViewersStore } from "@ogw_front/stores/viewers";

vi.setConfig({ testTimeout: 10_000 });

vi.mock(import("@vease/utils/external_stores"), () => ({
  getHybridViewerStore: vi.fn<typeof getHybridViewerStore>(),
}));

const SHOW_DELAY_MS = 200;
const SHOW_TIMEOUT_MS = 10_000;

function mockRenderWindow(renderWindow: { value?: object }): void {
  // oxlint-disable-next-line no-unsafe-type-assertion -- established pattern for mocking partial stores
  const store = { genericRenderWindow: renderWindow } as unknown as ReturnType<
    typeof getHybridViewerStore
  >;
  vi.mocked(getHybridViewerStore).mockReturnValue(store);
}

const MAX_VIEWERS = 4;
const BAD_REQUEST = 400;
const INTERNAL_SERVER_ERROR = 500;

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

    expectRouteResponse("viewers/list", list);
  });

  test("create-viewer duplicates the first viewer, linked when synced", async () => {
    mockRenderWindow({ value: {} });
    const createViewer = vi.spyOn(useViewersStore(), "createViewer").mockResolvedValue("viewer_3");

    const result = await controllerHandlers["create-viewer"]?.({ synced: true });

    expect(createViewer).toHaveBeenCalledWith("duplicate_linked", "viewer_1");
    expect(result).toMatchObject({ id: "viewer_3" });

    expectRouteResponse("viewers/create", result);
  });

  test("create-viewer answers once the new viewer shows", async () => {
    vi.useFakeTimers();
    const renderWindow: { value?: object } = {};
    mockRenderWindow(renderWindow);
    vi.spyOn(useViewersStore(), "createViewer").mockResolvedValue("viewer_3");

    const created = controllerHandlers["create-viewer"]?.({});
    await vi.advanceTimersByTimeAsync(SHOW_DELAY_MS);
    renderWindow.value = {};
    await vi.advanceTimersByTimeAsync(SHOW_DELAY_MS);
    const result = await created;
    vi.useRealTimers();

    expect(result).toMatchObject({ id: "viewer_3" });
  });

  test("create-viewer closes and rejects a viewer that never shows", async () => {
    vi.useFakeTimers();
    mockRenderWindow({});
    vi.spyOn(useViewersStore(), "createViewer").mockResolvedValue("viewer_3");

    const closeViewer = vi.spyOn(useViewersStore(), "closeViewer").mockResolvedValue();

    const created = controllerHandlers["create-viewer"]?.({});
    await Promise.all([
      expect(created).rejects.toMatchObject({
        message: "The new viewers did not show within 10 s: open the 3D view first",
        code: INTERNAL_SERVER_ERROR,
      }),
      vi.advanceTimersByTimeAsync(SHOW_TIMEOUT_MS + SHOW_DELAY_MS),
    ]);

    vi.useRealTimers();

    expect(closeViewer).toHaveBeenCalledExactlyOnceWith("viewer_3");
  });

  test("create-viewer rethrows the store error", async () => {
    vi.spyOn(useViewersStore(), "createViewer").mockRejectedValue(
      new Error("A project shows at most 4 viewers"),
    );

    await expect(controllerHandlers["create-viewer"]?.({})).rejects.toThrow(
      "A project shows at most 4 viewers",
    );
  });

  test("create-viewer keeps the response of a failed microservice call", async () => {
    const data = { code: 404, name: "Not Found", description: "No view with this id" };
    const failure = Object.assign(new Error("Request failed"), { data });
    vi.spyOn(useViewersStore(), "createViewer").mockRejectedValue(failure);

    const error: unknown = await controllerHandlers["create-viewer"]?.({}).catch(
      (error_: unknown) => error_,
    );

    expect(toErrorResponse(error)).toStrictEqual(data);
  });

  test("close-viewer closes the viewer and lists the open ones", async () => {
    const viewersStore = useViewersStore();
    const closeViewer = vi.spyOn(viewersStore, "closeViewer").mockImplementation(async (id) => {
      await Promise.resolve();
      viewersStore.viewers = viewersStore.viewers.filter((viewer) => viewer.id !== id);
      viewersStore.links = [];
    });

    const result = await controllerHandlers["close-viewer"]?.({ viewerId: "viewer_2" });

    expect(closeViewer).toHaveBeenCalledExactlyOnceWith("viewer_2");
    expect(result).toStrictEqual({
      viewers: [{ id: "viewer_1", name: "Viewer 1" }],
      links: [],
      maxViewers: MAX_VIEWERS,
    });

    expectRouteResponse("viewers/close", result);
  });

  test("create-viewer refuses more viewers than a project shows", async () => {
    const viewersStore = useViewersStore();
    viewersStore.viewers = Array.from({ length: MAX_VIEWERS }, (_viewer, index) => ({
      id: `viewer_${index}`,
      name: `Viewer ${index}`,
      view_id: `view_${index}`,
    }));
    const createViewer = vi.spyOn(viewersStore, "createViewer").mockResolvedValue("viewer_5");

    await expect(controllerHandlers["create-viewer"]?.({})).rejects.toMatchObject({
      message: "A project shows at most 4 viewers",
      code: BAD_REQUEST,
    });
    expect(createViewer).not.toHaveBeenCalled();
  });

  test("close-viewer refuses to close the last viewer", async () => {
    const viewersStore = useViewersStore();
    viewersStore.viewers = [{ id: "viewer_1", name: "Viewer 1", view_id: "view_1" }];
    const closeViewer = vi.spyOn(viewersStore, "closeViewer").mockResolvedValue();

    await expect(
      controllerHandlers["close-viewer"]?.({ viewerId: "viewer_1" }),
    ).rejects.toMatchObject({ message: "The last viewer cannot be closed", code: BAD_REQUEST });
    expect(closeViewer).not.toHaveBeenCalled();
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

    const result = await controllerHandlers["sync-viewers"]?.({ synced: true, viewerIds });

    expect(toggleSync).not.toHaveBeenCalled();

    expectRouteResponse("viewers/sync", result);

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

    const result = await controllerHandlers["set-viewer-count"]?.({ count: 3 });

    expect(setViewerCount).toHaveBeenCalledWith(3);

    expectRouteResponse("viewers/count", result);
  });

  test("set-viewer-count closes every new viewer that never shows", async () => {
    vi.useFakeTimers();
    mockRenderWindow({});
    const viewersStore = useViewersStore();
    vi.spyOn(viewersStore, "setViewerCount").mockImplementation(async () => {
      await Promise.resolve();
      viewersStore.viewers.push(
        { id: "viewer_3", name: "Viewer 3", view_id: "view_3" },
        { id: "viewer_4", name: "Viewer 4", view_id: "view_4" },
      );
    });
    const closeViewer = vi.spyOn(viewersStore, "closeViewer").mockResolvedValue();

    const resized = controllerHandlers["set-viewer-count"]?.({ count: 4 });
    await Promise.all([
      expect(resized).rejects.toThrow("The new viewers did not show within 10 s"),
      vi.advanceTimersByTimeAsync(SHOW_TIMEOUT_MS + SHOW_DELAY_MS),
    ]);

    vi.useRealTimers();

    expect(closeViewer.mock.calls).toStrictEqual([["viewer_3"], ["viewer_4"]]);
  });
});
