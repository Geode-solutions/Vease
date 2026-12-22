// The shots of a demo: which part of the page is framed, and when. Written next to the video, applied by montage.ts
import type { Locator, Page } from "@playwright/test";

import { waitForActionSettled } from "#ogw_e2e/wait_for_action_settled.js";

const ZOOM_MS = 800;
const SETTLE_MS = 300;
const MS_PER_SECOND = 1000;
const PADDING = 1.05;
const ROUNDING_PX = 1;
// The page is recorded at twice the size of the final video: up to this zoom, nothing is upscaled
const MAX_ZOOM = 2;

// The framed part of the page, as fractions of its size. The height fraction equals the width one: the ratio is kept
interface Frame {
  x: number;
  y: number;
  size: number;
}

// An area of the page, in pixels: for what is drawn in the 3D view, which has no element of its own
interface Area {
  x: number;
  y: number;
  width?: number;
  height?: number;
}

interface Shot extends Frame {
  // Seconds since the start of the video
  start: number;
  duration: number;
}

// A part of the recording played in a fixed time, whatever it took: without a GPU, the 3D view draws a few images per
// Second. Drawn one step at a time then sped up, a movement is smooth
interface Timelapse {
  start: number;
  end: number;
  duration: number;
}

const WIDE: Frame = { x: 0, y: 0, size: 1 };

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

function contains(outer: Required<Area>, inner: Required<Area>): boolean {
  return (
    inner.x >= outer.x - ROUNDING_PX &&
    inner.y >= outer.y - ROUNDING_PX &&
    inner.x + inner.width <= outer.x + outer.width + ROUNDING_PX &&
    inner.y + inner.height <= outer.y + outer.height + ROUNDING_PX
  );
}

async function boxOf(target: Locator | Area): Promise<Required<Area> | null> {
  if ("boundingBox" in target) {
    const box = await target.boundingBox();
    return box;
  }
  return { width: 0, height: 0, ...target };
}

class DemoCamera {
  public readonly shots: Shot[] = [];
  public readonly timelapses: Timelapse[] = [];
  private frame = WIDE;
  private startedAt = 0;
  private readonly page: Page;

  public constructor(page: Page) {
    this.page = page;
  }

  public start(): void {
    this.startedAt = Date.now();
  }

  // Zooms on the targets, all visible in the frame, and waits for the zoom to be over
  public async focus(...targets: (Locator | Area)[]): Promise<void> {
    const viewport = this.page.viewportSize();
    const boxes = await Promise.all(
      targets.map(async (target) => {
        const box = await boxOf(target);
        return box;
      }),
    );
    const visible = boxes.filter((box) => box !== null);
    if (viewport === null || visible.length === 0) {
      throw new Error("Nothing to focus on");
    }
    const left = Math.min(...visible.map((box) => box.x));
    const top = Math.min(...visible.map((box) => box.y));
    const right = Math.max(...visible.map((box) => box.x + box.width));
    const bottom = Math.max(...visible.map((box) => box.y + box.height));
    const size = clamp(
      Math.max((right - left) / viewport.width, (bottom - top) / viewport.height) * PADDING,
      1 / MAX_ZOOM,
      1,
    );
    await this.moveTo({
      size,
      x: clamp((left + right) / 2 / viewport.width - size / 2, 0, 1 - size),
      y: clamp((top + bottom) / 2 / viewport.height - size / 2, 0, 1 - size),
    });
  }

  // Zooms out just enough to show the targets, when a part of them is out of the frame
  public async reveal(...targets: (Locator | Area)[]): Promise<void> {
    const viewport = this.page.viewportSize();
    if (viewport === null) {
      return;
    }
    const framed = {
      x: this.frame.x * viewport.width,
      y: this.frame.y * viewport.height,
      width: this.frame.size * viewport.width,
      height: this.frame.size * viewport.height,
    };
    const boxes = await Promise.all(
      targets.map(async (target) => {
        const box = await boxOf(target);
        return box;
      }),
    );
    if (boxes.some((box) => box !== null && !contains(framed, box))) {
      await this.focus(framed, ...targets);
    }
  }

  public async wide(): Promise<void> {
    await this.moveTo(WIDE);
  }

  public async hold(milliseconds: number): Promise<void> {
    await this.page.waitForTimeout(milliseconds);
  }

  // Cuts the wait for the app: how long it takes depends on the machine
  public async settle(): Promise<void> {
    await this.timelapse(SETTLE_MS, async () => {
      await waitForActionSettled(this.page);
    });
  }

  // Films the steps, played in `duration` milliseconds in the video
  public async timelapse(duration: number, play: () => Promise<void>): Promise<void> {
    const start = this.now();
    await play();
    this.timelapses.push({ start, end: this.now(), duration: duration / MS_PER_SECOND });
  }

  private now(): number {
    return (Date.now() - this.startedAt) / MS_PER_SECOND;
  }

  private async moveTo(frame: Frame): Promise<void> {
    this.shots.push({
      ...frame,
      start: this.now(),
      duration: ZOOM_MS / MS_PER_SECOND,
    });
    this.frame = frame;
    await this.page.waitForTimeout(ZOOM_MS);
  }
}

export { DemoCamera, WIDE };
export type { Area, Frame, Shot, Timelapse };
