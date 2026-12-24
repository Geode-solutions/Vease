import { demo } from "@vease_demos/demo";
import { openFromSideBar } from "@vease_demos/objects";
import { prepareModel } from "@vease_demos/scene";

demo("chat", {
  prepare: prepareModel,
  play: async (tools) => {
    await openFromSideBar(tools, "chatNavButton", tools.window.getByText("Chat (beta)"));
  },
});
