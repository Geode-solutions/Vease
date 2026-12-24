// The demos of the layout of the viewers and of the sync of their cameras
import type { Page } from "@playwright/test";

import { READING_MS, RESULT_MS, prepareModel } from "./scene";
import { getViewerView, setViewersLayout, waitForViewersReady } from "#ogw_e2e/viewers.js";
import type { DemoTools } from "./demo";
import type { Point } from "./hand";

const LOADING_MS = 1000;
const TURN_MS = 1800;
const TURN_PX = 170;
// The part of a viewer free of panels
const FREE_AREA = { x: 0.6, y: 0.55 };

async function prepareViewers(window: Page, count: number): Promise<void> {
  await prepareModel(window);
  await setViewersLayout(window, count);
}

async function centerOfViewer(window: Page, index: number): Promise<Point> {
  const box = await getViewerView(window, index).boundingBox();
  if (box === null) {
    throw new Error("The viewer is not displayed");
  }
  return { x: box.x + box.width * FREE_AREA.x, y: box.y + box.height * FREE_AREA.y };
}

// Opens the layouts, chooses one and shows the viewers once they are drawn
async function chooseLayout({ window, camera, hand }: DemoTools, count: number): Promise<void> {
  const current = window.getByTestId("viewersLayoutCurrent");
  await camera.hold(READING_MS);
  await camera.focus(current);
  await hand.click(current);
  const layout = window.getByTestId(`viewersLayout_${count}`);
  await layout.waitFor();
  await camera.hold(READING_MS);
  await hand.click(layout);
  await camera.wide();
  await camera.timelapse(LOADING_MS, async () => {
    await window.getByTestId("viewerView").nth(count).waitFor({ state: "detached" });
    await getViewerView(window, count - 1).waitFor();
    await waitForViewersReady(window);
  });
  // Off the button, whose tooltip would hide a viewer
  await hand.moveTo(await centerOfViewer(window, 0));
  await camera.hold(RESULT_MS);
}

// Turns the camera of a viewer, with those synced with it
async function turnViewer({ window, camera, hand }: DemoTools, index: number): Promise<void> {
  const from = await centerOfViewer(window, index);
  await hand.moveTo(from);
  await hand.dragIn3D(TURN_MS, { x: from.x + TURN_PX, y: from.y });
  await camera.settle();
  await camera.hold(RESULT_MS);
}

export { chooseLayout, prepareViewers, turnViewer };
