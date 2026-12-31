import { CENTER, SURFACE, prepareMesh } from "@vease_demos/coloring";
import { openSettings, toggleVisibility } from "@vease_demos/scene";
import { demo } from "@vease_demos/demo";

demo("dataStyle.visibility", {
  prepare: async (window) => {
    await prepareMesh(window, SURFACE);
  },
  play: async (tools) => {
    const settings = await openSettings(tools, CENTER, SURFACE.menu);
    await toggleVisibility(tools, settings);
  },
});
