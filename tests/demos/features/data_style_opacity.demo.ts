import { CENTER, SOLID, prepareMesh } from "@vease_demos/coloring";
import { RESULT_MS, openSettings, sliderPoint } from "@vease_demos/scene";
import {
  setMeshEdgesVisibility,
  setMeshPolyhedraPolyhedronAttribute,
} from "#ogw_e2e/data/index.js";
import { demo } from "@vease_demos/demo";

const FIRST_RATIO = 0.15;
const LAST_RATIO = 0.4;
const DRAG_MS = 3000;

demo("dataStyle.opacity", {
  // The edges show what is behind the faces
  prepare: async (window) => {
    await prepareMesh(window, SOLID, async () => {
      await setMeshPolyhedraPolyhedronAttribute(window, "depth");
      await setMeshEdgesVisibility(window, true);
    });
  },
  play: async (tools) => {
    const { camera, hand } = tools;
    const settings = await openSettings(tools, CENTER, SOLID.menu);
    const slider = settings.getByTestId("opacitySlider");
    const first = await sliderPoint(slider, FIRST_RATIO);
    const last = await sliderPoint(slider, LAST_RATIO);
    await hand.moveTo(slider.locator(".v-slider-thumb"));
    await hand.dragIn3D(DRAG_MS, first, last);
    await camera.settle();
    await camera.hold(RESULT_MS);
  },
});
