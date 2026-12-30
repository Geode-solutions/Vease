import { READING_MS, RESULT_MS, openPanel, prepareModel } from "@vease_demos/scene";
import { demo } from "@vease_demos/demo";

const NAME = "Fault";
const TURN_START = { x: 700, y: 980 };
const TURN_END = { x: 1050, y: 860 };
const TURN_MS = 2400;

demo("viewerTools.cameraManager", {
  prepare: prepareModel,
  play: async (tools) => {
    const { window, camera, hand } = tools;
    const [panel, button] = await openPanel(tools, "cameraManagerButton");
    await hand.type(window.getByTestId("cameraPositionNameInput"), NAME);
    await hand.click(window.getByTestId("saveCameraPositionButton"));
    await camera.settle();
    await camera.hold(READING_MS);
    await camera.wide();
    // Another point of view, then back to the saved one
    await hand.moveTo(TURN_START);
    await hand.dragIn3D(TURN_MS, TURN_END);
    await camera.settle();
    if (!(await panel.isVisible())) {
      await hand.click(button);
      await panel.waitFor();
      await camera.settle();
    }
    await hand.click(window.getByTestId(`restoreCameraPosition${NAME}Button`));
    await camera.settle();
    await camera.hold(RESULT_MS);
  },
});
