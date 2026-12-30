import { demo } from "@vease_demos/demo";
import { openFromSideBar } from "@vease_demos/objects";
import { prepareModel } from "@vease_demos/scene";

demo("sideBar.extensions", {
  signedIn: true,
  prepare: prepareModel,
  play: async (tools) => {
    await openFromSideBar(
      tools,
      "extensionsNavButton",
      // The list of the marketplace, once loaded
      tools.window.locator(".ext-item").first(),
    );
  },
});
