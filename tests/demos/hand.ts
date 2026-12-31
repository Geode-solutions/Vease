// The hand of the user in a demo: only mouse and keyboard gestures that a user can do, slow enough to be followed
import type { Locator, Page } from "@playwright/test";

import type { DemoCamera } from "./camera";
import { waitForActionSettled } from "#ogw_e2e/wait_for_action_settled.js";

interface Point {
  x: number;
  y: number;
}

// The machine draws the page slower than a hand moves: the gestures get their duration in the video
const MOVE_MS = 600;
const MOVE_STEPS = 12;
const WHEEL_PX = 40;
const WHEEL_MS = 120;
const MAX_WHEEL_TURNS = 40;
const KEY_MS = 110;
const KEY_DELAY_MS = 60;
// A drag redrawing the 3D view at each step: one step per image of the video
const DRAG_IMAGE_MS = 85;
// The app applies most changes after a short delay
const APPLY_DELAY_MS = 250;
// The first move after a pause only wakes vtk.js up: a step is several moves in a row, as with a hand
const MOVES_PER_STEP = 4;

function eased(progress: number): number {
  return (1 - Math.cos(Math.PI * progress)) / 2;
}

function between(from: Point, end: Point, progress: number): Point {
  return { x: from.x + (end.x - from.x) * progress, y: from.y + (end.y - from.y) * progress };
}

async function centerOf(target: Locator | Point): Promise<Point> {
  if ("x" in target) {
    return target;
  }
  const box = await target.boundingBox();
  if (box === null) {
    throw new Error("The hand cannot reach a hidden element");
  }
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

class Hand {
  private readonly page: Page;
  private readonly camera: DemoCamera;
  private position: Point = { x: 1400, y: 950 };

  public constructor(page: Page, camera: DemoCamera) {
    this.page = page;
    this.camera = camera;
  }

  public async rest(): Promise<void> {
    await this.page.mouse.move(this.position.x, this.position.y);
  }

  public async moveTo(target: Locator | Point): Promise<void> {
    // Everything the hand reaches is shown in the video
    await this.camera.reveal(target);
    const end = await centerOf(target);
    const from = this.position;
    await this.camera.timelapse(MOVE_MS, async () => {
      for (let step = 1; step <= MOVE_STEPS; step += 1) {
        const point = between(from, end, eased(step / MOVE_STEPS));
        // oxlint-disable no-await-in-loop
        await this.page.mouse.move(point.x, point.y, {
          steps: step === MOVE_STEPS ? MOVES_PER_STEP : 1,
        });
        // oxlint-enable no-await-in-loop
      }
    });
    this.position = end;
  }

  public async click(target: Locator | Point): Promise<void> {
    await this.moveTo(target);
    await this.page.mouse.down();
    await this.page.mouse.up();
  }

  public async rightClick(target: Locator | Point): Promise<void> {
    await this.moveTo(target);
    await this.page.mouse.down({ button: "right" });
    await this.page.mouse.up({ button: "right" });
  }

  // Turns the wheel over a list until one of its items is in view
  public async scroll(list: Locator, item: Locator): Promise<void> {
    await this.moveTo(list);
    const listBox = await list.boundingBox();
    if (listBox === null) {
      throw new Error("The hand cannot scroll a hidden list");
    }
    for (let turn = 0; turn < MAX_WHEEL_TURNS; turn += 1) {
      // oxlint-disable no-await-in-loop
      const box = await item.boundingBox();
      if (box !== null && box.y + box.height <= listBox.y + listBox.height) {
        return;
      }
      await this.page.mouse.wheel(0, WHEEL_PX);
      await this.page.waitForTimeout(WHEEL_MS);
      // oxlint-enable no-await-in-loop
    }
    throw new Error("The item is not in the list");
  }

  public async type(field: Locator, text: string): Promise<void> {
    await this.click(field);
    await this.page.keyboard.press("ControlOrMeta+A");
    await this.camera.timelapse(text.length * KEY_MS, async () => {
      await this.page.keyboard.type(text, { delay: KEY_DELAY_MS });
    });
  }

  // Drags from the hand to each point, at the speed of a hand
  public async drag(...stops: Point[]): Promise<void> {
    await this.page.mouse.down();
    for (const stop of stops) {
      // oxlint-disable-next-line no-await-in-loop
      await this.moveTo(stop);
    }
    await this.page.mouse.up();
  }

  // The same when the 3D view follows the drag: waits for it at each step, then plays it in `duration` milliseconds
  public async dragIn3D(duration: number, ...stops: Point[]): Promise<void> {
    await this.page.mouse.down();
    await this.follow(duration, ...stops);
    await this.page.mouse.up();
  }

  // Moves over each point in turn, waiting for the 3D view at each step
  public async follow(duration: number, ...stops: Point[]): Promise<void> {
    const steps = Math.round(duration / DRAG_IMAGE_MS / stops.length);
    await this.camera.timelapse(duration, async () => {
      for (const stop of stops) {
        const from = this.position;
        for (let step = 1; step <= steps; step += 1) {
          const point = between(from, stop, eased(step / steps));
          // oxlint-disable no-await-in-loop
          await this.page.mouse.move(point.x, point.y, { steps: MOVES_PER_STEP });
          await this.page.waitForTimeout(APPLY_DELAY_MS);
          await waitForActionSettled(this.page);
          // oxlint-enable no-await-in-loop
        }
        this.position = stop;
      }
    });
  }
}

export { Hand };
export type { Point };
