import { CURVE, playAttribute, prepareMesh } from "@vease_demos/coloring";
import { demo } from "@vease_demos/demo";
import { setMeshPointsVisibility } from "#ogw_e2e/data/index.js";

demo("dataStyle.coloring.edge", {
  prepare: async (window) => {
    await prepareMesh(window, CURVE, async () => {
      await setMeshPointsVisibility(window, false);
    });
  },
  play: async (tools) => {
    await playAttribute(tools, CURVE, { style: "Edge attribute", attribute: "depth" });
  },
});
