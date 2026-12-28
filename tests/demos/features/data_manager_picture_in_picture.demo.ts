import { RESULT_MS, clickToolbar } from "@vease_demos/scene";
import { demo } from "@vease_demos/demo";
import { prepareObjects } from "@vease_demos/objects";

demo("dataManager.pictureInPicture", {
  prepare: async (window) => {
    await prepareObjects(window);
    await window.getByTestId("dataManagerNavButton").click();
  },
  play: async (tools) => {
    const { window, camera } = tools;
    await clickToolbar(tools, "dataManagerPiPButton");
    await window.getByTestId("dataManagerPiPExpandButton").waitFor();
    await camera.settle();
    await camera.wide();
    await camera.hold(RESULT_MS);
  },
});
