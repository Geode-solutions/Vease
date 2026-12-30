import { GRID, playAttribute, prepareMesh } from "@vease_demos/coloring";
import { RESULT_MS } from "@vease_demos/scene";
import { demo } from "@vease_demos/demo";

demo("dataStyle.coloring.vertex", {
  prepare: async (window) => {
    await prepareMesh(window, GRID);
  },
  play: async (tools) => {
    await playAttribute(tools, GRID, { style: "Vertex attribute", attribute: "test_vertex" });
    // The grid is taller than the frame
    await tools.camera.wide();
    await tools.camera.hold(RESULT_MS);
  },
});
