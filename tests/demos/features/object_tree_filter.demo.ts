import { GRID, prepareObjects } from "@vease_demos/objects";
import { READING_MS, RESULT_MS, clickToolbar } from "@vease_demos/scene";
import { demo } from "@vease_demos/demo";

demo("objectTree.filter", {
  prepare: prepareObjects,
  play: async (tools) => {
    const { window, camera, hand } = tools;
    await clickToolbar(tools, "filterObjectsButton");
    const checkbox = window.getByTestId(`filterCheckbox-${GRID.type}`).locator(".v-checkbox-btn");
    await checkbox.waitFor();
    await camera.settle();
    await camera.hold(READING_MS);
    await hand.click(checkbox.locator(".v-selection-control__wrapper"));
    await camera.settle();
    await camera.hold(RESULT_MS);
  },
});
