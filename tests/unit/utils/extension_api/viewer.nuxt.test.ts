// Third party imports
import { beforeEach, describe, expect, test, vi } from "vitest";
import { useHybridViewerStore } from "@ogw_front/stores/hybrid_viewer";

// Local imports
import { createViewer } from "@vease/utils/extension_api/viewer";
import { drawActors } from "@vease_tests/utils/extension_api_harness";
import { setupActivePinia } from "@vease_tests/utils";

const BOUNDS = [0, 1, 0, 2, 0, 3];
const LIMIT = 1e9;

vi.setConfig({ testTimeout: 10_000 });

describe("extension api viewer", () => {
  beforeEach(() => {
    setupActivePinia();
  });

  test("bounds gives the bounds of a drawn data, hidden or not", () => {
    drawActors({ shown: { bounds: BOUNDS }, hidden: { bounds: BOUNDS, visible: false } });
    const viewer = createViewer();

    expect(viewer.bounds("shown")).toStrictEqual(BOUNDS);
    expect(viewer.bounds("hidden")).toStrictEqual(BOUNDS);
  });

  test("bounds is undefined without a drawn data or a number", () => {
    drawActors({ empty: { bounds: [0, 1, 0, Number.NaN, 0, 3] } });
    const viewer = createViewer();

    expect(viewer.bounds("missing")).toBeUndefined();
    expect(viewer.bounds("empty")).toBeUndefined();
  });

  test("the bounds given cannot change the ones of the actor", () => {
    const bounds = [...BOUNDS];
    drawActors({ shown: { bounds } });
    const viewer = createViewer();
    viewer.bounds("shown")?.fill(0);
    viewer.visibleBounds()[0]?.fill(0);

    expect(bounds).toStrictEqual(BOUNDS);
  });

  test("visibleBounds skips the hidden actors and the bounds out of range", () => {
    drawActors({
      shown: { bounds: BOUNDS },
      hidden: { bounds: [0, 1, 0, 1, 0, 1], visible: false },
      limit: { bounds: [0, LIMIT, 0, 1, 0, 1] },
      negative: { bounds: [-LIMIT, 0, 0, 1, 0, 1] },
      empty: { bounds: [Number.NaN, 0, 0, 1, 0, 1] },
    });

    expect(createViewer().visibleBounds()).toStrictEqual([BOUNDS]);
  });

  test("focus and render go to the viewer", async () => {
    const hybridViewerStore = useHybridViewerStore();
    const focus = vi.spyOn(hybridViewerStore, "focusCameraOnObject").mockResolvedValue(undefined);
    const render = vi.spyOn(hybridViewerStore, "remoteRender").mockResolvedValue(undefined);
    const viewer = createViewer();
    viewer.focus("data-1");
    await viewer.render();

    expect(focus).toHaveBeenCalledExactlyOnceWith("data-1");
    expect(render).toHaveBeenCalledExactlyOnceWith();
  });
});
