import { SURFACE, playAttribute, prepareMesh } from "@vease_demos/coloring";
import { demo } from "@vease_demos/demo";

demo("dataStyle.coloring.polygon", {
  prepare: async (window) => {
    await prepareMesh(window, SURFACE);
  },
  play: async (tools) => {
    await playAttribute(tools, SURFACE, { style: "Polygon attribute", attribute: "test_polygon" });
  },
});
