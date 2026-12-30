// Makes the project that the demos open, before all of them
import { MODEL_PROJECT, buildModel } from "@vease_demos/scene";
import { VIEWPORT, test } from "@vease_demos/demo";
import { exportProject } from "@vease_tests/utils/project_interaction";

test("model", async ({ window }) => {
  await window.setViewportSize(VIEWPORT);
  await buildModel(window);
  await exportProject(window, MODEL_PROJECT);
});
