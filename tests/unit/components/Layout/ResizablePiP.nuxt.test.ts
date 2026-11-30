import { beforeEach, describe, expect, test, vi } from "vitest";
import { mountWithPlugins, setupActivePinia } from "@vease_tests/utils";
import type GlassCard from "@ogw_front/components/GlassCard.vue";
import ResizablePiP from "@vease/components/Layout/ResizablePiP.vue";

vi.setConfig({ testTimeout: 10_000 });

function getResizablePipElement(): HTMLElement {
  const pipElement = document.querySelector<HTMLElement>(".resizable-pip");
  if (pipElement === null) {
    throw new Error("Expected .resizable-pip element to be rendered");
  }
  return pipElement;
}

const DEFAULT_TEST_WIDTH = 560;
const DEFAULT_TEST_HEIGHT = 480;
const DEFAULT_TEST_Z_INDEX = 1500;
const MIN_TEST_WIDTH = 400;
const MIN_TEST_HEIGHT = 300;
const CUSTOM_TEST_WIDTH = 600;
const CUSTOM_TEST_HEIGHT = 500;
const CUSTOM_TEST_Z_INDEX = 2000;
const RIGHT_RESIZE_ZONE_INDEX = 3;

vi.mock(import("@ogw_front/components/GlassCard.vue"), () => ({
  // oxlint-disable-next-line no-unsafe-type-assertion -- stub only implements the subset of GlassCard this suite touches; defineComponent() can't be used here as it would reference the "vue" import from inside the hoisted vi.mock factory, which breaks at runtime
  default: {
    name: "GlassCard",
    props: ["escapeFunction"],
    template: "<div class='glass-card-stub'><slot name='handle' /><slot /></div>",
  } as unknown as typeof GlassCard,
}));

describe("resizablepip component", () => {
  beforeEach(() => {
    setupActivePinia();
  });

  test("renders slot content inside teleported container", () => {
    mountWithPlugins(ResizablePiP, {
      props: {
        defaultWidth: DEFAULT_TEST_WIDTH,
        defaultHeight: DEFAULT_TEST_HEIGHT,
        minWidth: MIN_TEST_WIDTH,
        minHeight: MIN_TEST_HEIGHT,
        storageKey: "resizable-pip-test-slots",
        escapeFunction: vi.fn<() => void>(),
      },
      slots: {
        default: "<div data-testid='pip-content'>Main Content</div>",
        handle: "<div data-testid='pip-handle'>Handle Content</div>",
      },
      attachTo: document.body,
    });

    expect(document.body.innerHTML).toContain("Main Content");
    expect(document.body.innerHTML).toContain("Handle Content");
  });

  test("applies default width height and z-index styles", () => {
    mountWithPlugins(ResizablePiP, {
      props: {
        defaultWidth: DEFAULT_TEST_WIDTH,
        defaultHeight: DEFAULT_TEST_HEIGHT,
        minWidth: MIN_TEST_WIDTH,
        minHeight: MIN_TEST_HEIGHT,
        storageKey: "resizable-pip-test-default",
        escapeFunction: vi.fn<() => void>(),
      },
      attachTo: document.body,
    });

    const pipElement = getResizablePipElement();

    expect(pipElement).toBeDefined();
    expect(pipElement.style.width).toBe(`${DEFAULT_TEST_WIDTH}px`);
    expect(pipElement.style.height).toBe(`${DEFAULT_TEST_HEIGHT}px`);
    expect(pipElement.style.zIndex).toBe(`${DEFAULT_TEST_Z_INDEX}`);
  });

  test("applies custom width height and z-index props", () => {
    mountWithPlugins(ResizablePiP, {
      props: {
        defaultWidth: CUSTOM_TEST_WIDTH,
        defaultHeight: CUSTOM_TEST_HEIGHT,
        zIndex: CUSTOM_TEST_Z_INDEX,
        minWidth: MIN_TEST_WIDTH,
        minHeight: MIN_TEST_HEIGHT,
        storageKey: "resizable-pip-test-custom",
        escapeFunction: vi.fn<() => void>(),
      },
      attachTo: document.body,
    });

    const pipElement = getResizablePipElement();

    expect(pipElement.style.width).toBe(`${CUSTOM_TEST_WIDTH}px`);
    expect(pipElement.style.height).toBe(`${CUSTOM_TEST_HEIGHT}px`);
    expect(pipElement.style.zIndex).toBe(`${CUSTOM_TEST_Z_INDEX}`);
  });

  test("handles resize events on pointerdown pointermove and pointerup", () => {
    mountWithPlugins(ResizablePiP, {
      props: {
        defaultWidth: CUSTOM_TEST_WIDTH,
        defaultHeight: CUSTOM_TEST_HEIGHT,
        minWidth: MIN_TEST_WIDTH,
        minHeight: MIN_TEST_HEIGHT,
        storageKey: "resizable-pip-test-resize",
        escapeFunction: vi.fn<() => void>(),
      },
      attachTo: document.body,
    });

    const resizeZones = document.querySelectorAll(".resizable-pip > div.position-absolute");
    const rightResizeZone = resizeZones[RIGHT_RESIZE_ZONE_INDEX];

    expect(rightResizeZone).toBeDefined();

    const pointerDownEvent = new Event("pointerdown", { bubbles: true });
    Object.assign(pointerDownEvent, { clientX: 100, clientY: 100 });
    rightResizeZone?.dispatchEvent(pointerDownEvent);

    const pointerMoveEvent = new Event("pointermove", { bubbles: true });
    Object.assign(pointerMoveEvent, { clientX: 150, clientY: 100 });
    document.dispatchEvent(pointerMoveEvent);

    const pointerUpEvent = new Event("pointerup", { bubbles: true });
    document.dispatchEvent(pointerUpEvent);

    const pipElement = getResizablePipElement();

    expect(pipElement.style.width).not.toBe("");
  });
});
