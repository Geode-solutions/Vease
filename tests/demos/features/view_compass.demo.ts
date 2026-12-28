import { READING_MS, RESULT_MS, prepareModel } from "@vease_demos/scene";
import { closeAllMenus } from "#ogw_e2e/app_interaction.js";
import { demo } from "@vease_demos/demo";
import { openSceneMenuItem } from "@vease_tests/utils/scene_tools";

demo("view.compass", {
  prepare: async (window) => {
    await prepareModel(window);
    await openSceneMenuItem(window, "sceneOrientationWidgetMenu");
    await window.getByTestId("sceneOrientationWidgetCompass").click();
    await closeAllMenus(window);
  },
  play: async ({ window, camera, hand }) => {
    const compass = window.getByTestId("orientationCompass");
    await camera.hold(READING_MS);
    await camera.focus(compass);
    await camera.hold(READING_MS);
    await hand.click(window.getByTestId("orientationCompass-E"));
    await camera.wide();
    await camera.settle();
    await camera.hold(RESULT_MS);
    await hand.click(compass);
    await camera.settle();
    await camera.hold(RESULT_MS);
  },
});
