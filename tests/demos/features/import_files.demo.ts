import path from "node:path";

import { MODEL, READING_MS, RESULT_MS, clickToolbar } from "@vease_demos/scene";
import { demo } from "@vease_demos/demo";
import { waitForImportDone } from "@vease_tests/utils/load";

const FILE = path.resolve(import.meta.dirname, "../../e2e/tests/data", MODEL.file);
const LOADING_MS = 1500;
const LOAD_TIMEOUT_MS = 8000;

demo("import.files", {
  play: async (tools) => {
    const { window, camera, hand } = tools;
    await clickToolbar(tools, "layoutImportButton");
    const stepper = window.getByTestId("DataImportStepper");
    await stepper.waitFor();
    await camera.settle();
    await camera.focus(stepper);
    await camera.hold(READING_MS);
    // The file dialog belongs to the system: it does not show in the video
    const fileChooserOpened = window.waitForEvent("filechooser");
    await hand.click(stepper.locator(".drag-card-inline"));
    const fileChooser = await fileChooserOpened;
    await fileChooser.setFiles(FILE);
    const finalize = window.getByTestId("finalizeImportButton");
    await finalize.waitFor();
    await camera.settle();
    await camera.hold(READING_MS);
    await hand.click(finalize);
    await camera.wide();
    await camera.timelapse(LOADING_MS, async () => {
      await waitForImportDone(window, LOAD_TIMEOUT_MS);
    });
    // The camera does not move by itself to the imported data
    await clickToolbar(tools, "resetCameraButton");
    await camera.settle();
    await camera.wide();
    await camera.hold(RESULT_MS);
  },
});
