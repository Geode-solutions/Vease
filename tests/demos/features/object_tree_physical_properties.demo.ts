import { MODEL, READING_MS, RESULT_MS, prepareModel } from "@vease_demos/scene";
import {
  getModelTreeSection,
  getPhysicalPropertyColoringButton,
} from "#ogw_e2e/object_trees/physical_properties.js";
import { AWAY } from "@vease_demos/menus";
import { demo } from "@vease_demos/demo";
import { expandMainObjectTree } from "#ogw_e2e/object_trees/main_object_tree.js";
import { objectRow } from "@vease_demos/objects";

const PROPERTY = "porosity";

demo("objectTree.physicalProperties", {
  prepare: async (window) => {
    await prepareModel(window);
    await expandMainObjectTree(window);
  },
  play: async ({ window, camera, hand }) => {
    const row = await objectRow(window, MODEL);
    await camera.hold(READING_MS);
    await camera.focus(row);
    await hand.click(row.getByTestId("expandModelComponentsButton"));
    await getModelTreeSection(window, "physicalProperties").waitFor();
    await camera.settle();
    await camera.wide();
    await camera.hold(READING_MS);
    await hand.click(getPhysicalPropertyColoringButton(window, PROPERTY));
    await camera.settle();
    // The pointed property highlights its components, over their new color
    await hand.moveTo(AWAY);
    await camera.settle();
    await camera.hold(RESULT_MS);
  },
});
