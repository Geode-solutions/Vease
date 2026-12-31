// The highlight of what is under the mouse, on the model
import { MODEL_AREA, READING_MS, RESULT_MS, clickToolbar, prepareModel } from "@vease_demos/scene";
import type { DemoSteps } from "@vease_demos/demo";

// On the front of the model, across its layers
const PATH = [
  { x: 1250, y: 800 },
  { x: 1050, y: 770 },
  { x: 760, y: 850 },
];
const HOVER_MS = 3600;

function highlightSteps(buttonTestId: string): DemoSteps {
  return {
    prepare: prepareModel,
    play: async (tools): Promise<void> => {
      const { window, camera, hand } = tools;
      await clickToolbar(tools, "highlightOnHoverButton");
      const button = window.getByTestId(buttonTestId);
      await button.waitFor();
      await camera.hold(READING_MS);
      await hand.click(button);
      await camera.settle();
      await camera.focus(MODEL_AREA);
      await hand.follow(HOVER_MS, ...PATH);
      await camera.hold(RESULT_MS);
    },
  };
}

export { highlightSteps };
