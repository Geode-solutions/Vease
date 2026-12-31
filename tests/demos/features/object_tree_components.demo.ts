import { MODEL, READING_MS, RESULT_MS, prepareModel } from "@vease_demos/scene";
import { demo } from "@vease_demos/demo";
import { expandMainObjectTree } from "#ogw_e2e/object_trees/main_object_tree.js";
import { getModelComponentsObjectTree } from "#ogw_e2e/object_trees/model_components_object_tree.js";
import { objectRow } from "@vease_demos/objects";

demo("objectTree.components", {
  prepare: async (window) => {
    await prepareModel(window);
    await expandMainObjectTree(window);
  },
  play: async ({ window, camera, hand }) => {
    const row = await objectRow(window, MODEL);
    await camera.hold(READING_MS);
    await camera.focus(row);
    await hand.click(row.getByTestId("expandModelComponentsButton"));
    const tree = getModelComponentsObjectTree(window);
    const blocks = tree.getByTestId("treeRowWrapper").filter({ hasText: "Blocks" }).first();
    await blocks.waitFor();
    await camera.settle();
    await camera.wide();
    await camera.hold(READING_MS);
    await hand.click(blocks.getByTestId("visibleObjectEyeButton"));
    await camera.settle();
    await camera.hold(RESULT_MS);
  },
});
