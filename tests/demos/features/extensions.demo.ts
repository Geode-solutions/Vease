import { demo } from "@vease_demos/demo";
import { openFromSideBar } from "@vease_demos/objects";
import { prepareModel } from "@vease_demos/scene";

demo("extensions", {
  prepare: prepareModel,
  play: async (tools) => {
    await openFromSideBar(
      tools,
      "extensionsNavButton",
      tools.window.getByRole("tab", { name: "Marketplace" }),
    );
  },
});
