import { RESULT_MS, openSettings, prepareModel, sliderPoint } from "@vease_demos/scene";
import { demo } from "@vease_demos/demo";

const BLOCK = { x: 1000, y: 760 };
const FIRST_RATIO = 0.3;
const LAST_RATIO = 0.12;
const DRAG_MS = 3000;

demo("dataStyle.width", {
  prepare: prepareModel,
  play: async (tools) => {
    const { camera, hand } = tools;
    const settings = await openSettings(tools, BLOCK, "modelEdgesMenu");
    await hand.click(settings.getByTestId("modelTab_model"));
    await hand.click(
      settings.getByTestId("modelEdgesVisibilitySwitch").locator(".v-switch__track"),
    );
    const slider = settings.getByTestId("modelEdgesWidthSlider");
    await slider.waitFor();
    await camera.settle();
    const first = await sliderPoint(slider, FIRST_RATIO);
    const last = await sliderPoint(slider, LAST_RATIO);
    await hand.moveTo(slider.locator(".v-slider-thumb"));
    await hand.dragIn3D(DRAG_MS, first, last);
    await camera.settle();
    await camera.hold(RESULT_MS);
  },
});
