import { MODEL_PROJECT, READING_MS, RESULT_MS, clickToolbar } from "@vease_demos/scene";
import { demo } from "@vease_demos/demo";

const LOADING_MS = 1200;

demo("project.import", {
  play: async (tools) => {
    const { window, camera, hand } = tools;
    await clickToolbar(tools, "projectMenuButton");
    const item = window.getByTestId("importProjectButton");
    await item.waitFor();
    await camera.hold(READING_MS);
    // The file dialog belongs to the system: it does not show in the video
    const fileChooserOpened = window.waitForEvent("filechooser");
    await hand.click(item);
    const fileChooser = await fileChooserOpened;
    await fileChooser.setFiles(MODEL_PROJECT);
    await camera.wide();
    await camera.timelapse(LOADING_MS, async () => {
      await window.getByTestId("feedbackSnackbar").first().waitFor();
    });
    await camera.settle();
    await camera.hold(RESULT_MS);
  },
});
