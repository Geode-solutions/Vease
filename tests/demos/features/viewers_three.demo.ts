import { chooseLayout } from "@vease_demos/viewers";
import { demo } from "@vease_demos/demo";
import { prepareModel } from "@vease_demos/scene";

demo("viewersThree", {
  prepare: prepareModel,
  play: async (tools) => {
    await chooseLayout(tools, 3);
  },
});
