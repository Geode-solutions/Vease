import { BASIN, useDemoCloudProjects } from "@vease_demos/cloud";
import { READING_MS, RESULT_MS, clickToolbar, prepareModel } from "@vease_demos/scene";
import { demo } from "@vease_demos/demo";

const SAVING_MS = 1000;

demo("project.saveToCloud", {
  signedIn: true,
  prepare: async (window) => {
    await prepareModel(window);
    await useDemoCloudProjects(window);
  },
  play: async (tools) => {
    const { window, camera, hand } = tools;
    await clickToolbar(tools, "projectMenuButton");
    const item = window.getByTestId("saveCloudProjectButton");
    await item.waitFor();
    await camera.hold(READING_MS);
    await hand.click(item);
    const name = window.getByTestId("cloudSaveName").getByRole("textbox");
    await name.waitFor();
    await camera.settle();
    await camera.focus(window.getByRole("dialog"));
    await hand.type(name, BASIN.name);
    await camera.hold(READING_MS);
    await hand.click(window.getByTestId("cloudSaveSubmit"));
    await camera.timelapse(SAVING_MS, async () => {
      await window.getByTestId("feedbackSnackbar").first().waitFor();
    });
    await camera.wide();
    await camera.settle();
    await camera.hold(RESULT_MS);
  },
});
