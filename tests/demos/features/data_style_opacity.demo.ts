import { RESULT_MS, openSettings, sliderPoint } from "@vease_demos/scene";
import { resetCamera, rotateCamera } from "#ogw_e2e/camera_interaction.js";
import {
  setMeshEdgesVisibility,
  setMeshPolyhedraPolyhedronAttribute,
} from "#ogw_e2e/data/index.js";
import type { Page } from "@playwright/test";
import { closeAllMenus } from "#ogw_e2e/app_interaction.js";
import { demo } from "@vease_demos/demo";
import { loadVeaseTestDatas } from "@vease_tests/utils/load";
import { openDataContextMenu } from "#ogw_e2e/object_trees/main_object_tree.js";

const SOLID = {
  file: "test.og_tso3d",
  type: "TetrahedralSolid3D",
  name: "test",
  attribute: "test_polyhedron",
};
const CENTER = { x: 960, y: 590 };
const VIEW_DRAG = { x: -190, y: -230 };
const FIRST_RATIO = 0.15;
const LAST_RATIO = 0.4;
const DRAG_MS = 3000;

// The edges show what is behind the faces
async function prepareSolid(window: Page): Promise<void> {
  await loadVeaseTestDatas(window, [SOLID.file]);
  await openDataContextMenu(window, SOLID.type, SOLID.name);
  await setMeshPolyhedraPolyhedronAttribute(window, SOLID.attribute);
  await setMeshEdgesVisibility(window, true);
  await closeAllMenus(window);
  await resetCamera(window);
  await rotateCamera(window, VIEW_DRAG.x, VIEW_DRAG.y);
}

demo("dataStyle.opacity", {
  prepare: prepareSolid,
  play: async (tools) => {
    const { camera, hand } = tools;
    const settings = await openSettings(tools, CENTER, "meshPolyhedraMenu");
    const slider = settings.getByTestId("opacitySlider");
    const first = await sliderPoint(slider, FIRST_RATIO);
    const last = await sliderPoint(slider, LAST_RATIO);
    await hand.moveTo(slider.locator(".v-slider-thumb"));
    await hand.dragIn3D(DRAG_MS, first, last);
    await camera.settle();
    await camera.hold(RESULT_MS);
  },
});
