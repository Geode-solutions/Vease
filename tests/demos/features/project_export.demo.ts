import { READING_MS, RESULT_MS, clickToolbar, prepareModel } from "@vease_demos/scene";
import { demo } from "@vease_demos/demo";

const SAVING_MS = 600;

demo("project.export", {
  prepare: prepareModel,
  play: async (tools) => {
    const { window, camera, hand } = tools;
    await clickToolbar(tools, "projectMenuButton");
    const item = window.getByTestId("exportProjectButton");
    await item.waitFor();
    await camera.hold(READING_MS);
    const downloaded = window.waitForEvent("download");
    await hand.click(item);
    await camera.timelapse(SAVING_MS, async () => {
      await downloaded;
    });
    await camera.wide();
    await camera.hold(RESULT_MS);
  },
});
