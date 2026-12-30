import { demo } from "@vease_demos/demo";
import { openFromSideBar } from "@vease_demos/objects";
import { prepareModel } from "@vease_demos/scene";

demo("sideBar.dataManager", {
  prepare: prepareModel,
  play: async (tools) => {
    await openFromSideBar(
      tools,
      "dataManagerNavButton",
      tools.window.getByTestId("dataManagerPiPButton"),
    );
  },
});
