import {
  BLOCK,
  READING_MS,
  openSettings,
  prepareModel,
  toggleVisibility,
} from "@vease_demos/scene";
import { demo } from "@vease_demos/demo";

demo("dataStyle.visibility.model", {
  prepare: prepareModel,
  play: async (tools) => {
    const settings = await openSettings(tools, BLOCK, "modelStyleMenu");
    await tools.hand.click(settings.getByTestId("modelTab_model"));
    await tools.camera.settle();
    await tools.camera.hold(READING_MS);
    await toggleVisibility(tools, settings);
  },
});
