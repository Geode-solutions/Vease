import { BACKGROUND, READING_MS, RESULT_MS, openSettings, prepareModel } from "@vease_demos/scene";
import { demo } from "@vease_demos/demo";

demo("scene.orientationWidget", {
  prepare: prepareModel,
  play: async (tools) => {
    const { window, camera, hand } = tools;
    const settings = await openSettings(tools, BACKGROUND, "sceneOrientationWidgetMenu");
    await hand.click(settings.getByTestId("sceneOrientationWidgetCompass"));
    const compass = window.getByTestId("orientationCompass");
    await compass.waitFor();
    await camera.settle();
    await camera.hold(READING_MS);
    await camera.focus(compass);
    await camera.hold(RESULT_MS);
  },
});
