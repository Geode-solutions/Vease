import {
  PIP_DEFAULT_HEIGHT,
  PIP_DEFAULT_WIDTH,
  PIP_MARGIN,
  PIP_RESIZE_DELTA,
  getResizablePipElement,
  mountPiP,
  pixels,
  resizeRightEdge,
} from "@vease_tests/utils/resizable_pip_harness";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import {
  clearDesktopSettings,
  mockDesktopSettings,
} from "@vease_tests/utils/desktop_settings_harness";
import { setupActivePinia } from "@vease_tests/utils";

vi.setConfig({ testTimeout: 10_000 });

const SAVED_X = 20;
const SAVED_Y = 30;
const SAVED_WIDTH = 450;
const SAVED_HEIGHT = 350;
const FAR_AWAY = 100_000;

describe("resizablepip geometry kept across launches", () => {
  beforeEach(() => {
    setupActivePinia();
    localStorage.clear();
    document.body.innerHTML = "";
  });

  afterEach(() => {
    clearDesktopSettings();
  });

  test("opens where and as large as the desktop settings keep it", () => {
    mockDesktopSettings({
      geometryRestorePipPosition: { x: SAVED_X, y: SAVED_Y },
      geometryRestorePipSize: { width: SAVED_WIDTH, height: SAVED_HEIGHT },
    });
    mountPiP("geometry-restore-pip");

    const pipElement = getResizablePipElement();

    expect(pipElement.style.left).toBe(`${SAVED_X}px`);
    expect(pipElement.style.top).toBe(`${SAVED_Y}px`);
    expect(pipElement.style.width).toBe(`${SAVED_WIDTH}px`);
    expect(pipElement.style.height).toBe(`${SAVED_HEIGHT}px`);
  });

  test("saves its size and position in the desktop settings after a resize", async () => {
    const writeSettings = mockDesktopSettings({
      geometrySavePipPosition: { x: SAVED_X, y: SAVED_Y },
    });
    mountPiP("geometry-save-pip");
    resizeRightEdge();

    await vi.waitFor(() => {
      expect(writeSettings).toHaveBeenCalledWith({
        geometrySavePipSize: {
          width: PIP_DEFAULT_WIDTH + PIP_RESIZE_DELTA,
          height: PIP_DEFAULT_HEIGHT,
        },
      });
    });

    expect(writeSettings).toHaveBeenCalledWith({
      geometrySavePipPosition: { x: SAVED_X, y: SAVED_Y },
    });
  });

  test("keeps reading the browser storage of the previous versions", () => {
    localStorage.setItem(
      "geometry-browser-pip-size",
      JSON.stringify({ width: SAVED_WIDTH, height: SAVED_HEIGHT }),
    );
    localStorage.setItem(
      "geometry-browser-pip-position",
      JSON.stringify({ x: SAVED_X, y: SAVED_Y }),
    );
    mountPiP("geometry-browser-pip");

    const pipElement = getResizablePipElement();

    expect(pipElement.style.left).toBe(`${SAVED_X}px`);
    expect(pipElement.style.width).toBe(`${SAVED_WIDTH}px`);
  });

  test("comes back inside the window when it was saved out of it", () => {
    localStorage.setItem(
      "geometry-clamp-pip-position",
      JSON.stringify({ x: FAR_AWAY, y: FAR_AWAY }),
    );
    mountPiP("geometry-clamp-pip");

    const pipElement = getResizablePipElement();

    expect(pixels(pipElement.style.left)).toBeLessThanOrEqual(
      globalThis.innerWidth - PIP_DEFAULT_WIDTH,
    );
    expect(pixels(pipElement.style.top)).toBeLessThanOrEqual(
      globalThis.innerHeight - PIP_DEFAULT_HEIGHT,
    );
    expect(pixels(pipElement.style.left)).toBeGreaterThanOrEqual(0);
  });

  test("opens at its default size until it is resized, even below its minimum size", () => {
    mountPiP("geometry-default-pip", PIP_DEFAULT_WIDTH + PIP_RESIZE_DELTA);

    const pipElement = getResizablePipElement();

    expect(pipElement.style.width).toBe(`${PIP_DEFAULT_WIDTH}px`);
    expect(pixels(pipElement.style.left)).toBe(
      globalThis.innerWidth - PIP_DEFAULT_WIDTH - PIP_MARGIN,
    );
  });
});
