import { READING_MS, RESULT_MS, openSettings, prepareModel, sliderPoint } from "@vease_demos/scene";
import { demo } from "@vease_demos/demo";

// Along the hues
const ORANGE_RATIO = 0.08;
const BLOCK = { x: 1000, y: 760 };

demo("dataStyle.coloring.constant", {
  prepare: prepareModel,
  play: async (tools) => {
    const { window, camera, hand } = tools;
    const settings = await openSettings(tools, BLOCK, "modelStyleMenu");
    await hand.click(settings.getByTestId("coloringStyleSelector").filter({ visible: true }));
    const item = window.getByRole("option", { name: "Constant", exact: true });
    await item.waitFor();
    await camera.settle();
    await camera.hold(READING_MS);
    await hand.click(item);
    await camera.settle();
    const picker = settings.getByTestId("colorPicker").filter({ visible: true });
    await picker.waitFor();
    await hand.click(await sliderPoint(picker.locator(".v-slider").first(), ORANGE_RATIO));
    await camera.settle();
    await camera.hold(RESULT_MS);
  },
});
