import { RESULT_MS, openSettings, prepareModel, sliderPoint } from "@vease_demos/scene";
import { demo } from "@vease_demos/demo";

const BLOCK = { x: 1250, y: 790 };
const FIRST_RATIO = 0.7;
const LAST_RATIO = 0.35;
const DRAG_MS = 3000;

demo("dataStyle.size", {
  prepare: prepareModel,
  play: async (tools) => {
    const { camera, hand } = tools;
    const settings = await openSettings(tools, BLOCK, "modelPointsMenu");
    await hand.click(settings.locator(".v-switch__track").filter({ visible: true }));
    const slider = settings.getByTestId("modelComponentPointsSizeSlider").filter({ visible: true });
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
