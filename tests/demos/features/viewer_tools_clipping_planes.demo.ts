import { type Locator, expect } from "@playwright/test";

import { READING_MS, RESULT_MS, openPanel, prepareModel } from "@vease_demos/scene";
import type { Point } from "@vease_demos/hand";
import { demo } from "@vease_demos/demo";

// The part of the model left by the plane
const CUT_AREA = { x: 525, y: 330, width: 550, height: 595 };
// The face of the plane, below its arrow, as fractions of the small view of the panel
const PLANE_GRIP = { x: 0.51, y: 0.7 };
// The plane slides along its arrow: pixels on the screen, from the grip
const PLANE_STOPS = [
  { x: -31, y: 6 },
  { x: 33, y: -7 },
];
const DRAG_MS = 4000;

async function planeGrip(panel: Locator): Promise<Point> {
  const view = await panel.locator("canvas").boundingBox();
  if (view === null) {
    throw new Error("The clipping panel has no 3D view");
  }
  return { x: view.x + view.width * PLANE_GRIP.x, y: view.y + view.height * PLANE_GRIP.y };
}

demo("viewerTools.clippingPlanes", {
  prepare: prepareModel,
  play: async (tools) => {
    const { camera, hand } = tools;
    const [panel, button] = await openPanel(tools, "clippingPlanesButton");
    const originX = panel.getByTestId("planeOriginInput").first().locator("input");
    const initialX = await originX.inputValue();
    const grip = await planeGrip(panel);
    await hand.moveTo(grip);
    await camera.hold(READING_MS);
    await camera.focus(panel, button, CUT_AREA);
    await hand.dragIn3D(
      DRAG_MS,
      ...PLANE_STOPS.map((stop) => ({ x: grip.x + stop.x, y: grip.y + stop.y })),
    );
    await expect(originX).not.toHaveValue(initialX);
    await camera.hold(RESULT_MS);
  },
});
