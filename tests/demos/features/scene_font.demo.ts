import { BACKGROUND, RESULT_MS, SCALE_AREA, openSettings, prepareScale } from "@vease_demos/scene";
import { chooseIn } from "@vease_demos/coloring";
import { demo } from "@vease_demos/demo";

demo("scene.font", {
  prepare: prepareScale,
  play: async (tools) => {
    const settings = await openSettings(tools, BACKGROUND, "sceneTextMenu");
    await chooseIn(tools, settings.getByTestId("sceneFontFamilySelect"), "Courier");
    await tools.camera.focus(SCALE_AREA);
    await tools.camera.hold(RESULT_MS);
  },
});
