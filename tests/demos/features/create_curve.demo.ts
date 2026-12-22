import { MODEL_AREA, READING_MS, RESULT_MS, clickToolbar, prepareModel } from "@vease_demos/scene";
import { demo } from "@vease_demos/demo";

const POINTS = [
  { x: 640, y: 840 },
  { x: 800, y: 740 },
  { x: 960, y: 690 },
  { x: 1120, y: 590 },
  { x: 1250, y: 640 },
];

demo("createCurve", {
  prepare: prepareModel,
  play: async (tools) => {
    const { window, camera, hand } = tools;
    await clickToolbar(tools, "createButton");
    const panel = window.getByTestId("createToolsPanel");
    await panel.waitFor();
    await camera.settle();
    await camera.focus(panel);
    await hand.click(window.getByTestId("createToolCard-Curve"));
    await camera.settle();
    await camera.hold(READING_MS);
    await hand.click(window.getByTestId("pickButton"));
    await camera.settle();
    await camera.wide();
    for (const point of POINTS) {
      // oxlint-disable no-await-in-loop
      await hand.click(point);
      await camera.settle();
      // oxlint-enable no-await-in-loop
    }
    await hand.click(window.getByTestId("pickingActiveChip"));
    await camera.settle();
    await hand.click(window.getByTestId("submitButton"));
    await camera.settle();
    await camera.focus(MODEL_AREA);
    await camera.hold(RESULT_MS);
  },
});
