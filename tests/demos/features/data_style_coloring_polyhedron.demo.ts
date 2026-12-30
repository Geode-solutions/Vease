import { SOLID, playAttribute, prepareMesh } from "@vease_demos/coloring";
import { demo } from "@vease_demos/demo";

demo("dataStyle.coloring.polyhedron", {
  prepare: async (window) => {
    await prepareMesh(window, SOLID);
  },
  play: async (tools) => {
    await playAttribute(tools, SOLID, {
      style: "Polyhedron attribute",
      attribute: "test_polyhedron",
    });
  },
});
