import { BLOCK, RESULT_MS, openSettings, prepareModel } from "@vease_demos/scene";
import { chooseAttribute, chooseStyle } from "@vease_demos/coloring";
import { demo } from "@vease_demos/demo";

// The panel leaves this block in view

demo("dataStyle.coloring.component", {
  prepare: prepareModel,
  play: async (tools) => {
    const settings = await openSettings(tools, BLOCK, "modelStyleMenu");
    await chooseStyle(tools, settings, "Polyhedron attribute");
    await chooseAttribute(tools, settings, "depth");
    await tools.camera.hold(RESULT_MS);
  },
});
