// A project saved to the cloud, opened again from the list and from its link, then deleted.
// It needs the Cloud-API of the branch (global_setup.ts) and the bucket of the cloud projects. The branch
// APIs share their database with the real one: the project is deleted whatever happens

// Third party imports
import { type Page, expect } from "@playwright/test";

// Local imports
import {
  cloudProjectLink,
  deleteFromCloud,
  openCloudProjectLink,
  openFromCloud,
  saveToCloud,
} from "@vease_tests/utils/cloud_projects";
import { apiStoreBaseUrl } from "@vease_tests/utils/pinia";
import { browserNeedsSession } from "@vease_tests/utils/navigate_session";
import { deleteCloudProjects } from "@vease_tests/utils/cloud_api";
import { getMainObjectTree } from "#ogw_e2e/object_trees/main_object_tree.js";
import { loadVeaseTestDatas } from "@vease_tests/utils/load";
import { moveMouseOutOfTheWay } from "#ogw_e2e/app_interaction.js";
import { polygonalSurfaceGeodeObjectType } from "#ogw_e2e/constants.js";
import { test } from "@vease_tests/utils/fixtures";

// Constants
const MESH_FILE = "test.og_psf3d";
const TEST_TIMEOUT_MS = 480_000;
// Without it, a click on something missing would wait for the end of the test, and leave the cleanup no time
const ACTION_TIMEOUT_MS = 30_000;

test.use({ suiteId: import.meta.url });

// The requests of the page carry tokens and signed URLs, and its dialogs show emails: CI uploads the
// Traces, videos and screenshots with the Playwright report of this public repo
test.use({ trace: "off", video: "off", screenshot: "off" });

// The cloud project drives the deployed app, which has no cloud projects before its release.
// Remove this skip once the deployed app ships them
test.skip(({ mode }) => mode === "CLOUD", "The deployed app has no cloud projects yet");

test.skip(({ mode }) => mode === "DESKTOP", "The project links open the web app");

// A browser build only signs in on CI
test.skip(!browserNeedsSession(), "No account is signed in: the cloud projects belong to one");

async function expectMeshLoaded(window: Page): Promise<void> {
  await expect(getMainObjectTree(window)).toContainText(polygonalSurfaceGeodeObjectType);
}

test("save, open and delete a cloud project", async ({ window, restartApp }, testInfo) => {
  test.setTimeout(TEST_TIMEOUT_MS);

  window.setDefaultTimeout(ACTION_TIMEOUT_MS);
  // The browser projects run at the same time, with the same account
  const name = `e2e cloud project ${Date.now()} ${testInfo.project.name}`;
  const apiBaseUrl = await apiStoreBaseUrl(window);
  try {
    await loadVeaseTestDatas(window, [MESH_FILE]);
    await saveToCloud(window, name);

    // A new app holds no data: what it shows comes from the cloud
    const newWindow = await restartApp();
    newWindow.setDefaultTimeout(ACTION_TIMEOUT_MS);
    await openFromCloud(newWindow, name);
    await expectMeshLoaded(newWindow);

    const link = await cloudProjectLink(newWindow);
    await openCloudProjectLink(newWindow, link);
    await expectMeshLoaded(newWindow);

    expect(new URL(newWindow.url()).searchParams.has("project")).toBe(false);

    await deleteFromCloud(newWindow, name);
    // For the screenshot: the mouse is left on a button that shows a tooltip
    await moveMouseOutOfTheWay(newWindow);
  } finally {
    // Nothing is left to delete when the interface did it
    await deleteCloudProjects(apiBaseUrl, name);
  }
});
