import {
  CENTER,
  SOLID,
  chooseAttribute,
  chooseStyle,
  pickShade,
  prepareMesh,
} from "@vease_demos/coloring";
import { RESULT_MS, openSettings, sliderPoint } from "@vease_demos/scene";
import { demo } from "@vease_demos/demo";

// Along the hues
const ORANGE_RATIO = 0.08;

// From one style to another: each one has its own demo
demo("dataStyle.coloring", {
  prepare: async (window) => {
    await prepareMesh(window, SOLID);
  },
  play: async (tools) => {
    const settings = await openSettings(tools, CENTER, SOLID.menu);
    await chooseStyle(tools, settings, "Polyhedron attribute");
    await chooseAttribute(tools, settings, "test_polyhedron");
    await tools.camera.hold(RESULT_MS);
    await chooseStyle(tools, settings, "Constant");
    const hue = settings.getByTestId("colorPicker").locator(".v-slider").first();
    await tools.hand.click(await sliderPoint(hue, ORANGE_RATIO));
    await tools.camera.settle();
    await pickShade(tools, settings);
    await tools.camera.hold(RESULT_MS);
  },
});
