// Node imports
import path from "node:path";

// Third party imports
import { expect } from "@playwright/test";

// Local imports
import { dropFileOnViewer, getTreeRows } from "@vease_tests/utils/multi_viewers";
import { setViewersLayout } from "#ogw_e2e/viewers.js";
import { test } from "@vease_tests/utils/fixtures";
import { waitForImportDone } from "@vease_tests/utils/load";

// Constants
const droppedFile = path.join(import.meta.dirname, "data", "test.og_brep");
const FIRST_VIEWER = 0;
const SECOND_VIEWER = 1;
const LOAD_TIMEOUT_MS = 8000;

test.use({ suiteId: import.meta.url });

test.describe.configure({ mode: "serial" });

test("a file dropped on a viewer shows in every viewer", async ({ window }) => {
  await setViewersLayout(window, 2);
  await dropFileOnViewer(window, SECOND_VIEWER, droppedFile);
  await window.getByTestId("finalizeImportButton").click();
  await waitForImportDone(window, LOAD_TIMEOUT_MS);

  await expect(getTreeRows(window, FIRST_VIEWER).first()).toBeAttached();
  await expect(getTreeRows(window, SECOND_VIEWER).first()).toBeAttached();
});
