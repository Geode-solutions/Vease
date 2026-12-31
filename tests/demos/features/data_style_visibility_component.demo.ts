import { BLOCK, openSettings, prepareModel, toggleVisibility } from "@vease_demos/scene";
import { demo } from "@vease_demos/demo";

demo("dataStyle.visibility.component", {
  prepare: prepareModel,
  play: async (tools) => {
    const settings = await openSettings(tools, BLOCK, "modelStyleMenu");
    await toggleVisibility(tools, settings);
  },
});
