import { READING_MS, RESULT_MS, openPanel, prepareModel } from "@vease_demos/scene";
import { demo } from "@vease_demos/demo";

demo("viewerTools.screenshot", {
  prepare: prepareModel,
  play: async (tools) => {
    const { window, camera, hand } = tools;
    await openPanel(tools, "screenshotButton");
    await hand.type(window.getByTestId("screenshotFileNameInput"), "north_view");
    await camera.hold(READING_MS);
    const download = window.waitForEvent("download");
    await hand.click(window.getByTestId("screenshotActionButton"));
    await camera.timelapse(READING_MS, async () => {
      await download;
    });
    await camera.wide();
    await camera.hold(RESULT_MS);
  },
});
