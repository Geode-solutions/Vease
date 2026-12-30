import { demo } from "@vease_demos/demo";
import { openFromSideBar } from "@vease_demos/objects";
import { prepareModel } from "@vease_demos/scene";

demo("sideBar.activity", {
  prepare: prepareModel,
  play: async (tools) => {
    await openFromSideBar(tools, "activityNavButton", tools.window.getByTestId("activity"));
  },
});
