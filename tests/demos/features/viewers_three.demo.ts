import { chooseLayout } from "@vease_demos/viewers";
import { demo } from "@vease_demos/demo";
import { prepareModel } from "@vease_demos/scene";

demo("viewers.three", {
  prepare: prepareModel,
  play: async (tools) => {
    await chooseLayout(tools, 3);
  },
});
