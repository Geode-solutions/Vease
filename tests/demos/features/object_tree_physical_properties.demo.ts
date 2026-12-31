import { READING_MS, RESULT_MS } from "@vease_demos/scene";
import {
  getModelTreeSection,
  getPhysicalPropertyColoringButton,
} from "#ogw_e2e/object_trees/physical_properties.js";
import { resetCamera, rotateCamera } from "#ogw_e2e/camera_interaction.js";
import { AWAY } from "@vease_demos/menus";
import { demo } from "@vease_demos/demo";
import { expandMainObjectTree } from "#ogw_e2e/object_trees/main_object_tree.js";
import { loadOgwTestDatas } from "@vease_tests/utils/load";
import { objectRow } from "@vease_demos/objects";

const FILE = "test_physical_properties.og_brep";
const TYPE = "BRep";
const PROPERTY = "porosity";
const VIEW_DRAG = { x: -190, y: -230 };

demo("objectTree.physicalProperties", {
  prepare: async (window) => {
    await loadOgwTestDatas(window, [FILE]);
    await resetCamera(window);
    await rotateCamera(window, VIEW_DRAG.x, VIEW_DRAG.y);
    await expandMainObjectTree(window);
  },
  play: async ({ window, camera, hand }) => {
    const row = await objectRow(window, { type: TYPE, name: "test" });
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
