import { CURVE, playAttribute, prepareMesh } from "@vease_demos/coloring";
import { demo } from "@vease_demos/demo";

demo("coloringEdge", {
  prepare: async (window) => {
    await prepareMesh(window, CURVE);
  },
  play: async (tools) => {
    await playAttribute(tools, CURVE, { style: "Edge attribute", attribute: "test_edge" });
  },
});
