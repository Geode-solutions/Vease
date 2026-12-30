import { READING_MS, RESULT_MS, openSettings, prepareModel } from "@vease_demos/scene";
import { chooseAttribute, chooseStyle } from "@vease_demos/coloring";
import { demo } from "@vease_demos/demo";

// The panel leaves this block in view
const BLOCK = { x: 1250, y: 790 };

demo("dataStyle.coloring.type", {
  prepare: prepareModel,
  play: async (tools) => {
    const settings = await openSettings(tools, BLOCK, "modelStyleMenu");
    await tools.hand.click(settings.getByTestId("modelTab_type"));
    await tools.camera.settle();
    await tools.camera.hold(READING_MS);
    await chooseStyle(tools, settings, "Polyhedron attribute");
    await chooseAttribute(tools, settings, "test_polyhedron");
    await tools.camera.hold(RESULT_MS);
  },
});
