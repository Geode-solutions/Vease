import { CENTER, SOLID, prepareMesh } from "@vease_demos/coloring";
import { openSettings, toggleVisibility } from "@vease_demos/scene";
import { demo } from "@vease_demos/demo";

demo("dataStyle.visibility.points", {
  prepare: async (window) => {
    await prepareMesh(window, SOLID);
  },
  play: async (tools) => {
    const settings = await openSettings(tools, CENTER, "meshPointsMenu");
    await toggleVisibility(tools, settings);
  },
});
