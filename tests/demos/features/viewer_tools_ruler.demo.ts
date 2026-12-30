import { MODEL_AREA, READING_MS, RESULT_MS, openPanel, prepareModel } from "@vease_demos/scene";
import { demo } from "@vease_demos/demo";

const FIRST_POINT = { x: 640, y: 640 };
const SECOND_POINT = { x: 1200, y: 540 };

demo("viewerTools.ruler", {
  prepare: prepareModel,
  play: async (tools) => {
    const { camera, hand } = tools;
    const [panel, button] = await openPanel(tools, "rulerButton");
    await camera.focus(panel, button, MODEL_AREA);
    await hand.click(FIRST_POINT);
    await camera.settle();
    await camera.hold(READING_MS);
    await hand.click(SECOND_POINT);
    await camera.settle();
    await camera.hold(RESULT_MS);
  },
});
