// Third party imports
import { vi } from "vitest";

// Local imports
import ResizablePiP from "@vease/components/Layout/ResizablePiP.vue";
import { mountWithPlugins } from "@vease_tests/utils";

const PIP_DEFAULT_WIDTH = 560;
const PIP_DEFAULT_HEIGHT = 480;
const PIP_MIN_WIDTH = 400;
const PIP_MIN_HEIGHT = 300;
// The space the window keeps from the bottom right corner of the page
const PIP_MARGIN = 16;
// How far resizeRightEdge drags the right edge
const PIP_RESIZE_DELTA = 50;
const RESIZE_START = 100;
const RIGHT_RESIZE_ZONE_INDEX = 3;

// A PiP window of PIP_DEFAULT_WIDTH x PIP_DEFAULT_HEIGHT, kept under the given storage key
function mountPiP(storageKey: string, minWidth = PIP_MIN_WIDTH): void {
  mountWithPlugins(ResizablePiP, {
    props: {
      defaultWidth: PIP_DEFAULT_WIDTH,
      defaultHeight: PIP_DEFAULT_HEIGHT,
      minWidth,
      minHeight: PIP_MIN_HEIGHT,
      storageKey,
      escapeFunction: vi.fn<() => void>(),
    },
    attachTo: document.body,
  });
}

// Drags the right edge of the mounted PiP window PIP_RESIZE_DELTA pixels to the right
function resizeRightEdge(): void {
  const resizeZones = document.querySelectorAll(".resizable-pip > div.position-absolute");
  const rightResizeZone = resizeZones[RIGHT_RESIZE_ZONE_INDEX];
  const pointerDownEvent = new Event("pointerdown", { bubbles: true });
  Object.assign(pointerDownEvent, { clientX: RESIZE_START, clientY: RESIZE_START });
  rightResizeZone?.dispatchEvent(pointerDownEvent);
  const pointerMoveEvent = new Event("pointermove", { bubbles: true });
  Object.assign(pointerMoveEvent, {
    clientX: RESIZE_START + PIP_RESIZE_DELTA,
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

export {
  PIP_DEFAULT_HEIGHT,
  PIP_DEFAULT_WIDTH,
  PIP_MARGIN,
  PIP_RESIZE_DELTA,
  getResizablePipElement,
  mountPiP,
  pixels,
  resizeRightEdge,
};
