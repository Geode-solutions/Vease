import { MODEL_AREA, RESULT_MS, clickToolbar, prepareModel } from "@vease_demos/scene";
import { demo } from "@vease_demos/demo";

demo("viewerTools.gridScale", {
  prepare: prepareModel,
  play: async (tools) => {
    const { camera } = tools;
    const button = await clickToolbar(tools, "gridScaleButton");
    await camera.settle();
    await camera.focus(button, MODEL_AREA);
    await camera.hold(RESULT_MS);
  },
});
