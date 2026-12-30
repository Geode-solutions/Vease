import { MODEL_AREA, READING_MS, RESULT_MS, clickToolbar, prepareModel } from "@vease_demos/scene";
import { demo } from "@vease_demos/demo";

const CORNER = { x: 1180, y: 420 };
const TURN = [
  { x: 960, y: 560 },
  { x: 700, y: 600 },
];
const TURN_MS = 3000;

demo("viewerTools.centerOnClick", {
  prepare: prepareModel,
  play: async (tools) => {
    const { camera, hand } = tools;
    await clickToolbar(tools, "centerOnClickButton");
    await camera.settle();
    await camera.focus(MODEL_AREA);
    await hand.click(CORNER);
    await camera.settle();
    await camera.hold(READING_MS);
    const [start, end] = TURN;
    if (start !== undefined && end !== undefined) {
      await hand.moveTo(start);
      await hand.dragIn3D(TURN_MS, end);
    }
    await camera.settle();
    await camera.hold(RESULT_MS);
  },
});
