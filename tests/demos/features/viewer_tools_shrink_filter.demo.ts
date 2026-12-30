import { MODEL_AREA, RESULT_MS, openPanel, prepareModel, sliderPoint } from "@vease_demos/scene";
import { demo } from "@vease_demos/demo";

const FIRST_RATIO = 0.35;
const LAST_RATIO = 0.8;
const DRAG_MS = 3400;

demo("viewerTools.shrinkFilter", {
  prepare: prepareModel,
  play: async (tools) => {
    const { window, camera, hand } = tools;
    const [panel, button] = await openPanel(tools, "shrinkFilterButton");
    const slider = window.getByTestId("shrinkFactorSlider");
    const first = await sliderPoint(slider, FIRST_RATIO);
    const last = await sliderPoint(slider, LAST_RATIO);
    await hand.moveTo(slider.locator(".v-slider-thumb"));
    await camera.focus(panel, button, MODEL_AREA);
    await hand.dragIn3D(DRAG_MS, first, last);
    await camera.settle();
    await camera.hold(RESULT_MS);
  },
});
