import { RESULT_MS, clickToolbar } from "@vease_demos/scene";
import { demo } from "@vease_demos/demo";
import { prepareObjects } from "@vease_demos/objects";

demo("objectTree.fold", {
  prepare: prepareObjects,
  play: async (tools) => {
    const { camera, hand } = tools;
    const button = await clickToolbar(tools, "CollapseOrExpandAll");
    await camera.settle();
    await camera.hold(RESULT_MS);
    await hand.click(button);
    await camera.settle();
    await camera.hold(RESULT_MS);
  },
});
