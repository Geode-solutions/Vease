import { RESULT_MS, clickToolbar, prepareModel } from "@vease_demos/scene";
import { demo } from "@vease_demos/demo";

demo("topBar.theme", {
  prepare: prepareModel,
  play: async (tools) => {
    const { camera, hand } = tools;
    const button = await clickToolbar(tools, "colorThemeToggle");
    await camera.settle();
    await camera.wide();
    await camera.hold(RESULT_MS);
    await hand.click(button);
    await camera.settle();
    await camera.hold(RESULT_MS);
  },
});
