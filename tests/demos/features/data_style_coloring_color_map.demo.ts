import { CENTER, SOLID, prepareMesh } from "@vease_demos/coloring";
import { READING_MS, RESULT_MS, openSettings } from "@vease_demos/scene";
import { demo } from "@vease_demos/demo";
import { setMeshPolyhedraPolyhedronAttribute } from "#ogw_e2e/data/index.js";

const COLOR_MAP = "vikO";

demo("dataStyle.coloring.colorMap", {
  prepare: async (window) => {
    await prepareMesh(window, SOLID, async () => {
      await setMeshPolyhedraPolyhedronAttribute(window, "test_polyhedron");
    });
  },
  play: async (tools) => {
    const { window, camera, hand } = tools;
    const settings = await openSettings(tools, CENTER, SOLID.menu);
    await hand.click(settings.getByTestId("colorMapPicker"));
    const filter = window.getByTestId("colorMapListFilter").filter({ visible: true });
    await filter.waitFor();
    await camera.settle();
    await camera.hold(READING_MS);
    await hand.type(filter.locator("input"), COLOR_MAP);
    await window.getByTestId("colorMapListLoading").waitFor({ state: "detached" });
    await camera.settle();
    await camera.hold(READING_MS);
    await hand.click(
      window
        .getByTestId("colorMapList")
        .getByText(COLOR_MAP, { exact: true })
        .filter({ visible: true })
        .first(),
    );
    await camera.settle();
    await camera.hold(RESULT_MS);
  },
});
