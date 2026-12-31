import { BASIN, useDemoCloudProjects } from "@vease_demos/cloud";
import { READING_MS, RESULT_MS, clickToolbar } from "@vease_demos/scene";
import { demo } from "@vease_demos/demo";

const LOADING_MS = 1200;

demo("project.openFromCloud", {
  signedIn: true,
  prepare: useDemoCloudProjects,
  play: async (tools) => {
    const { window, camera, hand } = tools;
    await clickToolbar(tools, "projectMenuButton");
    const item = window.getByTestId("openCloudProjectButton");
    await item.waitFor();
    await camera.hold(READING_MS);
    await hand.click(item);
    const row = window.getByTestId("cloudProjectRow").filter({ hasText: BASIN.name });
    await row.waitFor();
    await camera.settle();
    await camera.focus(window.getByRole("dialog"));
    await camera.hold(READING_MS);
    await hand.click(row.getByTestId("cloudProjectImport"));
    await camera.wide();
    await camera.timelapse(LOADING_MS, async () => {
      await window.getByTestId("feedbackSnackbar").first().waitFor();
    });
    await camera.settle();
    await camera.hold(RESULT_MS);
  },
});
