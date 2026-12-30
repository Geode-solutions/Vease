import { GRID, prepareObjects } from "@vease_demos/objects";
import { RESULT_MS, clickToolbar } from "@vease_demos/scene";
import { demo } from "@vease_demos/demo";

demo("objectTree.search", {
  prepare: prepareObjects,
  play: async (tools) => {
    const { window, camera, hand } = tools;
    await clickToolbar(tools, "searchObjectsButton");
    const field = window.getByTestId("searchObjectsInput").locator("input");
    await field.waitFor();
    await camera.settle();
    await hand.type(field, GRID.name);
    await camera.settle();
    await camera.hold(RESULT_MS);
  },
});
