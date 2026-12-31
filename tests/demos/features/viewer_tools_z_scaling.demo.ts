import {
  MODEL_AREA,
  READING_MS,
  RESULT_MS,
  openPanel,
  prepareModel,
  sliderPoint,
} from "@vease_demos/scene";
import { demo } from "@vease_demos/demo";
import { setZScaling } from "#ogw_e2e/camera_interaction.js";

// About five times the height
const Z_RATIO = 0.445;

demo("viewerTools.zScaling", {
  prepare: async (window) => {
    await prepareModel(window);
    await setZScaling(window, 1);
  },
  play: async (tools) => {
    const { window, camera, hand } = tools;
    const [panel, button] = await openPanel(tools, "zScalingButton");
    const slider = panel.locator(".v-slider");
    await hand.moveTo(slider.locator(".v-slider-thumb"));
    await hand.drag(await sliderPoint(slider, Z_RATIO));
    await camera.hold(READING_MS);
    await camera.focus(panel, button, MODEL_AREA);
    await hand.click(window.getByTestId("toolPanelActionButton"));
    await camera.settle();
    await camera.hold(RESULT_MS);
  },
});
