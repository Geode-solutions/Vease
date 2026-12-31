import { RESULT_MS, openCreateTool, prepareModel, submitCreateTool } from "@vease_demos/scene";
import { demo } from "@vease_demos/demo";

const HORIZONS = ["Top Maui Supergroup", "Top Te Kuiti Group"];

demo("create.horizonStack", {
  prepare: prepareModel,
  play: async (tools) => {
    const { window, camera, hand } = tools;
    await openCreateTool(tools, "HorizonStack");
    await hand.type(window.getByTestId("horizonStackName").locator("input"), "Pukekohe");
    for (const [index, horizon] of HORIZONS.entries()) {
      // oxlint-disable no-await-in-loop
      if (index > 0) {
        await hand.click(window.getByTestId("addHorizonButton"));
        await camera.settle();
      }
      await hand.type(window.getByTestId(`horizonStackHorizon-${index}`).locator("input"), horizon);
      // oxlint-enable no-await-in-loop
    }
    await submitCreateTool(tools);
    // It has nothing to draw: the object tree opens its column
    const openButton = window.getByTestId("openObjectButton");
    await camera.focus(window.getByTestId("mainObjectTree"));
    await hand.click(openButton);
    const column = window.getByTestId("horizonStackColumn");
    await column.waitFor();
    await camera.settle();
    await camera.focus(window.getByTestId("horizonStackDialogName"), column);
    await camera.hold(RESULT_MS);
  },
});
