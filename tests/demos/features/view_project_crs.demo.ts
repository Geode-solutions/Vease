import { READING_MS, RESULT_MS, clickToolbar, prepareModel } from "@vease_demos/scene";
import { demo } from "@vease_demos/demo";
import { waitForCrsDialog } from "#ogw_e2e/crs_list.js";

const CRS = "New Zealand Transverse Mercator";
const LOADING_MS = 800;

demo("view.projectCrs", {
  prepare: prepareModel,
  play: async (tools) => {
    const { window, camera, hand } = tools;
    await clickToolbar(tools, "projectCrs");
    const field = window.getByTestId("crsSearchInput").locator("input");
    await camera.wide();
    await camera.timelapse(LOADING_MS, async () => {
      await field.waitFor();
      await waitForCrsDialog(window);
    });
    await camera.focus(window.locator(".v-overlay--active .v-card-text"));
    await camera.hold(READING_MS);
    await hand.type(field, CRS);
    await camera.settle();
    const row = window.getByTestId("crsTable").locator("tbody tr").filter({ hasText: CRS });
    await hand.click(row.first().locator("td").last());
    await camera.hold(READING_MS);
    await hand.click(window.getByTestId("projectCrsApply"));
    await camera.timelapse(LOADING_MS, async () => {
      await field.waitFor({ state: "hidden" });
    });
    await camera.wide();
    await camera.settle();
    await camera.focus(window.getByTestId("projectCrs"));
    await camera.hold(RESULT_MS);
  },
});
