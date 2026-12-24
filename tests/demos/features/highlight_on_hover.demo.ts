import { MODEL_AREA, READING_MS, RESULT_MS, clickToolbar, prepareModel } from "@vease_demos/scene";
import { demo } from "@vease_demos/demo";

const PATH = [
  { x: 1150, y: 560 },
  { x: 950, y: 600 },
  { x: 760, y: 720 },
];
const HOVER_MS = 3600;

demo("highlightOnHover", {
  prepare: prepareModel,
  play: async (tools) => {
    const { window, camera, hand } = tools;
    await clickToolbar(tools, "highlightOnHoverButton");
    const cells = window.getByTestId("highlightOnHoverCellsButton");
    await cells.waitFor();
    await camera.hold(READING_MS);
    await hand.click(cells);
    await camera.settle();
    await camera.focus(MODEL_AREA);
    await hand.follow(HOVER_MS, ...PATH);
    await camera.hold(RESULT_MS);
  },
});
