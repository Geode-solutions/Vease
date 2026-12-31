import {
  BACKGROUND,
  RESULT_MS,
  SCALE_AREA,
  openSettings,
  prepareScale,
  sliderPoint,
} from "@vease_demos/scene";
import { demo } from "@vease_demos/demo";
import { pickShade } from "@vease_demos/coloring";

// Along the hues
const BLUE_RATIO = 0.6;

demo("scene.textColor", {
  prepare: prepareScale,
  play: async (tools) => {
    const settings = await openSettings(tools, BACKGROUND, "sceneTextMenu");
    await tools.hand.click(await sliderPoint(settings.locator(".v-slider").first(), BLUE_RATIO));
    await tools.camera.settle();
    await pickShade(tools, settings);
    await tools.camera.focus(SCALE_AREA);
    await tools.camera.hold(RESULT_MS);
  },
});
