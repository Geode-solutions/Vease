import { chooseLayout, prepareViewers } from "@vease_demos/viewers";
import { demo } from "@vease_demos/demo";

demo("viewers.one", {
  prepare: async (window) => {
    await prepareViewers(window, 2);
  },
  play: async (tools) => {
    await chooseLayout(tools, 1);
  },
});
