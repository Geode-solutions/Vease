// Third party imports
import { beforeEach, describe, expect, test, vi } from "vitest";

// Local imports
import { drawActors, openViewers, spyViewer } from "@vease_tests/utils/extension_api_harness";
import { createViewer } from "@vease/utils/extension_api/viewer";
import { setupActivePinia } from "@vease_tests/utils";

const BOUNDS = [0, 1, 0, 2, 0, 3];
const OTHER_BOUNDS = [2, 3, 2, 4, 1, 4];
const LIMIT = 1e9;
const FIRST = "viewer_1";
const SECOND = "viewer_2";

vi.setConfig({ testTimeout: 10_000 });

describe("extension api viewer", () => {
  beforeEach(() => {
    setupActivePinia();
    openViewers([FIRST, SECOND]);
  });

  test("bounds gives the bounds of a drawn data, hidden or not", () => {
    drawActors(FIRST, { shown: { bounds: BOUNDS }, hidden: { bounds: BOUNDS, visible: false } });
    const viewer = createViewer();

    expect(viewer.bounds("shown")).toStrictEqual(BOUNDS);
    expect(viewer.bounds("hidden")).toStrictEqual(BOUNDS);
  });

  test("bounds is undefined without a drawn data or a number", () => {
    drawActors(FIRST, { empty: { bounds: [0, 1, 0, Number.NaN, 0, 3] } });
    const viewer = createViewer();

    expect(viewer.bounds("missing")).toBeUndefined();
    expect(viewer.bounds("empty")).toBeUndefined();
  });

  test("the bounds given cannot change the ones of the actor", () => {
    const bounds = [...BOUNDS];
    drawActors(FIRST, { shown: { bounds } });
    const viewer = createViewer();
    viewer.bounds("shown")?.fill(0);
    viewer.visibleBounds()[0]?.fill(0);

    expect(bounds).toStrictEqual(BOUNDS);
  });

  test("visibleBounds skips the hidden actors and the bounds out of range", () => {
    drawActors(FIRST, {
      shown: { bounds: BOUNDS },
      hidden: { bounds: [0, 1, 0, 1, 0, 1], visible: false },
      limit: { bounds: [0, LIMIT, 0, 1, 0, 1] },
      negative: { bounds: [-LIMIT, 0, 0, 1, 0, 1] },
      empty: { bounds: [Number.NaN, 0, 0, 1, 0, 1] },
    });

    expect(createViewer().visibleBounds()).toStrictEqual([BOUNDS]);
  });

  test("the bounds come from the first viewer", () => {
    drawActors(FIRST, { shown: { bounds: BOUNDS } });
    drawActors(SECOND, { shown: { bounds: OTHER_BOUNDS }, other: { bounds: OTHER_BOUNDS } });
    const viewer = createViewer();

    expect(viewer.bounds("shown")).toStrictEqual(BOUNDS);
    expect(viewer.bounds("other")).toBeUndefined();
    expect(viewer.visibleBounds()).toStrictEqual([BOUNDS]);

    // The first viewer is the first one open, whatever its id
    openViewers([SECOND]);

    expect(viewer.bounds("shown")).toStrictEqual(OTHER_BOUNDS);
  });

  test("focus and render reach every viewer", async () => {
    const first = spyViewer(FIRST);
    const second = spyViewer(SECOND);
    const viewer = createViewer();
    viewer.focus("data-1");
    await viewer.render();

    expect(first.focus).toHaveBeenCalledExactlyOnceWith("data-1");
    expect(second.focus).toHaveBeenCalledExactlyOnceWith("data-1");
    expect(first.render).toHaveBeenCalledExactlyOnceWith();
    expect(second.render).toHaveBeenCalledExactlyOnceWith();
  });

  test("nothing is drawn, focused nor rendered while no viewer is open", async () => {
    drawActors(FIRST, { shown: { bounds: BOUNDS } });
    const { focus, render } = spyViewer(FIRST);
    openViewers([]);
    const viewer = createViewer();
    viewer.focus("shown");
    await viewer.render();

    expect(viewer.bounds("shown")).toBeUndefined();
    expect(viewer.visibleBounds()).toStrictEqual([]);
    expect(focus).not.toHaveBeenCalled();
    expect(render).not.toHaveBeenCalled();
  });
});
