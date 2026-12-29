// The screenshot of the whole page captures the tab or the Electron window, which the test browser of OpenGeodeWeb-Front
// Does not support: the other options of the screenshot tool are tested there (suite viewer_tools/camera)

// Third party imports
import { expect } from "@playwright/test";

// Local imports
import { closeFeedbackSnackbar } from "#ogw_e2e/app_interaction.js";
import { loadVeaseTestDatas } from "@vease_tests/utils/load";
import { test } from "@vease_tests/utils/fixtures";
import { waitForActionSettled } from "#ogw_e2e/wait_for_action_settled.js";

test.use({ suiteId: import.meta.url });

test.describe.configure({ mode: "serial" });

test("load", async ({ window }) => {
  await loadVeaseTestDatas(window, ["test.og_brep"]);
});

test("screenshot file with UI", async ({ window }) => {
  await window.getByTestId("screenshotButton").click();
  await window.getByTestId("screenshotFileButton").click();
  await window.getByTestId("screenshotFileNameInput").locator("input").fill("screenshot ui");
  await window.getByTestId("screenshotIncludeUiSwitch").getByRole("checkbox").check();
  await window.getByTestId("screenshotActionButton").click();
  await waitForActionSettled(window);

  await expect(window.getByTestId("feedbackSnackbar")).toContainText("Screenshot downloaded");

  await closeFeedbackSnackbar(window);
});
