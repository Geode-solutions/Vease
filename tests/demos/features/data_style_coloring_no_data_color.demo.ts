import { CENTER, SURFACE, pickShade, prepareMesh } from "@vease_demos/coloring";
import { READING_MS, RESULT_MS, openSettings, sliderPoint } from "@vease_demos/scene";
import { demo } from "@vease_demos/demo";
import { setMeshPolygonsVertexAttribute } from "#ogw_e2e/data/index.js";

// Along the hues
const BLUE_RATIO = 0.6;

demo("dataStyle.coloring.noDataColor", {
  prepare: async (window) => {
    await prepareMesh(window, SURFACE, async () => {
      await setMeshPolygonsVertexAttribute(window, "volcanic_thickness");
    });
  },
  play: async (tools) => {
    const { window, camera, hand } = tools;
    const settings = await openSettings(tools, CENTER, SURFACE.menu);
    await hand.click(settings.getByTestId("noDataColorBtn"));
    const picker = window.getByTestId("colorPicker").filter({ visible: true });
    await picker.waitFor();
    await camera.settle();
    await camera.hold(READING_MS);
    await hand.click(await sliderPoint(picker.locator(".v-slider").first(), BLUE_RATIO));
    await camera.settle();
    await pickShade(tools, window);
    await camera.hold(RESULT_MS);
  },
});
