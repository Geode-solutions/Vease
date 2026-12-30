import { READING_MS, RESULT_MS } from "@vease_demos/scene";
import { openTableOverView, prepareObjects } from "@vease_demos/objects";
import { demo } from "@vease_demos/demo";

demo("dataManager.visibility", {
  prepare: async (window) => {
    await prepareObjects(window);
    await openTableOverView(window);
  },
  play: async ({ window, camera, hand }) => {
    const eye = window.getByTestId("toggleVisibilityHeaderButton");
    await camera.hold(READING_MS);
    await hand.click(eye);
    await camera.settle();
    await camera.hold(RESULT_MS);
    await hand.click(eye);
    await camera.settle();
    await camera.hold(RESULT_MS);
  },
});
