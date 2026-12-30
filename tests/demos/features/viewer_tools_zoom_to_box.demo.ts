import { MODEL_AREA, RESULT_MS, clickToolbar, prepareModel } from "@vease_demos/scene";
import { demo } from "@vease_demos/demo";

// Around the fault
const BOX_START = { x: 800, y: 500 };
const BOX_END = { x: 1150, y: 700 };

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
