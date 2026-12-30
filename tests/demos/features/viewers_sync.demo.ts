import { prepareViewers, turnViewer } from "@vease_demos/viewers";
import { clickToolbar } from "@vease_demos/scene";
import { demo } from "@vease_demos/demo";

demo("viewers.sync", {
  prepare: async (window) => {
    await prepareViewers(window, 3);
  },
  play: async (tools) => {
    await clickToolbar(tools, "viewersSyncSwitch");
    await tools.camera.settle();
    await tools.camera.wide();
    await turnViewer(tools, 0);
  },
});
