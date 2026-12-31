import { RESULT_MS, clickToolbar, prepareModel } from "@vease_demos/scene";
import { activateZoomToBox, drawZoomBox, rotateCamera } from "#ogw_e2e/camera_interaction.js";
import { demo } from "@vease_demos/demo";

// Lost: too close to a corner of the model, and turned away
const LOST = { zoomX: -560, zoomY: -320, turnX: 120, turnY: 60 };

demo("viewerTools.resetCamera", {
  prepare: async (window) => {
    await prepareModel(window);
    await activateZoomToBox(window);
    await drawZoomBox(window, LOST.zoomX, LOST.zoomY);
    await rotateCamera(window, LOST.turnX, LOST.turnY);
  },
  play: async (tools) => {
    await clickToolbar(tools, "resetCameraButton");
    await tools.camera.settle();
    await tools.camera.wide();
    await tools.camera.hold(RESULT_MS);
  },
});
