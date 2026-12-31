import { MODEL_AREA, RESULT_MS, openPanel, prepareModel } from "@vease_demos/scene";
import { demo } from "@vease_demos/demo";

demo("viewerTools.cameraOrientation", {
  prepare: prepareModel,
  play: async (tools) => {
    const { window, camera, hand } = tools;
    const [panel, button] = await openPanel(tools, "cameraOrientationButton");
    await camera.focus(panel, button, MODEL_AREA);
    await hand.click(window.getByTestId("cameraOrientationZPlusButton"));
    await camera.settle();
    await camera.hold(RESULT_MS);
    await hand.click(window.getByTestId("cameraOrientationYMinusButton"));
    await camera.settle();
    await camera.hold(RESULT_MS);
  },
});
