import { CENTER, SOLID, prepareMesh } from "@vease_demos/coloring";
import { READING_MS, RESULT_MS, openSettings } from "@vease_demos/scene";
import { demo } from "@vease_demos/demo";
import { setMeshPolyhedraPolyhedronAttribute } from "#ogw_e2e/data/index.js";

const MINIMUM = "0";
const MAXIMUM = "50";

demo("dataStyle.coloring.range", {
  prepare: async (window) => {
    await prepareMesh(window, SOLID, async () => {
      await setMeshPolyhedraPolyhedronAttribute(window, "test_polyhedron");
    });
  },
  play: async (tools) => {
    const { window, camera, hand } = tools;
    const settings = await openSettings(tools, CENTER, SOLID.menu);
    await hand.type(settings.getByTestId("attributeMinInput").locator("input"), MINIMUM);
    await window.keyboard.press("Enter");
    await camera.settle();
    await camera.hold(READING_MS);
    await hand.type(settings.getByTestId("attributeMaxInput").locator("input"), MAXIMUM);
    await window.keyboard.press("Enter");
    await camera.settle();
    await camera.hold(RESULT_MS);
    await hand.click(settings.getByTestId("resetRangeButton"));
    await camera.settle();
    await camera.hold(RESULT_MS);
  },
});
