import { type Mock, afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { mountWithPlugins, setupActivePinia } from "@vease_tests/utils";
import ResizablePiP from "@vease/components/Layout/ResizablePiP.vue";

vi.setConfig({ testTimeout: 10_000 });

const DEFAULT_TEST_WIDTH = 560;
const DEFAULT_TEST_HEIGHT = 480;
const MIN_TEST_WIDTH = 400;
const MIN_TEST_HEIGHT = 300;
const RIGHT_RESIZE_ZONE_INDEX = 3;
const SAVED_X = 20;
const SAVED_Y = 30;
const SAVED_WIDTH = 450;
const SAVED_HEIGHT = 350;
const FAR_AWAY = 100_000;
const RESIZE_START = 100;
const RESIZE_DELTA = 50;
// The space the window keeps from the bottom right corner of the page
const MARGIN = 16;

type WriteSettings = (settings: Record<string, unknown>) => Promise<unknown>;

// The desktop app: the settings of every launch, kept in its settings.json
function mockDesktopSettings(appSettings: Record<string, unknown>): Mock<WriteSettings> {
  const writeSettings = vi.fn<WriteSettings>(async () => {
    await Promise.resolve();
  });
  Object.assign(globalThis, {
    electronAPI: { app_settings: appSettings, app_settings_write: writeSettings },
  });
  return writeSettings;
}

function mountPiP(storageKey: string): void {
  mountWithPlugins(ResizablePiP, {
    props: {
      defaultWidth: DEFAULT_TEST_WIDTH,
      defaultHeight: DEFAULT_TEST_HEIGHT,
      minWidth: MIN_TEST_WIDTH,
      minHeight: MIN_TEST_HEIGHT,
      storageKey,
      escapeFunction: vi.fn<() => void>(),
    },
    attachTo: document.body,
  });
}

function resizeRightEdge(): void {
  const resizeZones = document.querySelectorAll(".resizable-pip > div.position-absolute");
  const rightResizeZone = resizeZones[RIGHT_RESIZE_ZONE_INDEX];
  const pointerDownEvent = new Event("pointerdown", { bubbles: true });
  Object.assign(pointerDownEvent, { clientX: RESIZE_START, clientY: RESIZE_START });
  rightResizeZone?.dispatchEvent(pointerDownEvent);
  const pointerMoveEvent = new Event("pointermove", { bubbles: true });
  Object.assign(pointerMoveEvent, {
    clientX: RESIZE_START + RESIZE_DELTA,
    clientY: RESIZE_START,
  });
  document.dispatchEvent(pointerMoveEvent);
  document.dispatchEvent(new Event("pointerup", { bubbles: true }));
}

// A style length, such as `20px`, in pixels
function pixels(length: string): number {
  return Number(length.replace(/px$/u, ""));
}

function getResizablePipElement(): HTMLElement {
  const pipElement = document.querySelector<HTMLElement>(".resizable-pip");
  if (pipElement === null) {
    throw new Error("Expected .resizable-pip element to be rendered");
  }
  return pipElement;
}

describe("resizablepip geometry kept across launches", () => {
  beforeEach(() => {
    setupActivePinia();
    localStorage.clear();
    document.body.innerHTML = "";
  });

  afterEach(() => {
    Reflect.deleteProperty(globalThis, "electronAPI");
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
          width: DEFAULT_TEST_WIDTH + RESIZE_DELTA,
          height: DEFAULT_TEST_HEIGHT,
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
      globalThis.innerWidth - DEFAULT_TEST_WIDTH,
    );
    expect(pixels(pipElement.style.top)).toBeLessThanOrEqual(
      globalThis.innerHeight - DEFAULT_TEST_HEIGHT,
    );
    expect(pixels(pipElement.style.left)).toBeGreaterThanOrEqual(0);
  });

  test("opens at its default size until it is resized, even below its minimum size", () => {
    mountWithPlugins(ResizablePiP, {
      props: {
        defaultWidth: DEFAULT_TEST_WIDTH,
        defaultHeight: DEFAULT_TEST_HEIGHT,
        minWidth: DEFAULT_TEST_WIDTH + RESIZE_DELTA,
        minHeight: MIN_TEST_HEIGHT,
        storageKey: "geometry-default-pip",
        escapeFunction: vi.fn<() => void>(),
      },
      attachTo: document.body,
    });

    const pipElement = getResizablePipElement();

    expect(pipElement.style.width).toBe(`${DEFAULT_TEST_WIDTH}px`);
    expect(pixels(pipElement.style.left)).toBe(globalThis.innerWidth - DEFAULT_TEST_WIDTH - MARGIN);
  });
});
