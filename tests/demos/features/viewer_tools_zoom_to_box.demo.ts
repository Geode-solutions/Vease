import { MODEL_AREA, RESULT_MS, clickToolbar, prepareModel } from "@vease_demos/scene";
import { demo } from "@vease_demos/demo";

// Around a fault
const BOX_START = { x: 950, y: 620 };
const BOX_END = { x: 1300, y: 820 };

demo("viewerTools.zoomToBox", {
  prepare: prepareModel,
  play: async (tools) => {
    const { camera, hand } = tools;
    await clickToolbar(tools, "zoomToBoxButton");
    await camera.settle();
    await camera.focus(MODEL_AREA);
    await hand.moveTo(BOX_START);
    await hand.drag(BOX_END);
    await camera.settle();
    await camera.hold(RESULT_MS);
  },
});
