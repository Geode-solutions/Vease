import { MODEL, RESULT_MS, clickToolbar, prepareModel } from "@vease_demos/scene";
import { closeAllMenus } from "#ogw_e2e/app_interaction.js";
import { demo } from "@vease_demos/demo";
import { loadVeaseTestDatas } from "@vease_tests/utils/load";
import { openModelComponentsTree } from "#ogw_e2e/object_trees/model_components_object_tree.js";

const BREP = { file: "test.og_brep", type: "BRep", name: "test" };

demo("objectTree.models", {
  prepare: async (window) => {
    await prepareModel(window);
    await loadVeaseTestDatas(window, [BREP.file]);
    await openModelComponentsTree(window, MODEL.type, MODEL.name);
    await openModelComponentsTree(window, BREP.type, BREP.name);
    await closeAllMenus(window);
  },
  play: async (tools) => {
    const { camera, hand } = tools;
    const button = await clickToolbar(tools, "toggleAllModelTreesButton");
    await camera.settle();
    await camera.wide();
    await camera.hold(RESULT_MS);
    await hand.click(button);
    await camera.settle();
    await camera.hold(RESULT_MS);
  },
});
