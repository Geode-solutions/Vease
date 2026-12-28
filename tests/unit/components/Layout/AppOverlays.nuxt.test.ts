// Third party imports
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { flushPromises } from "@vue/test-utils";

// Local imports
import { type CloudDialog, useCloudProjectStore } from "@vease/stores/cloud_project";
import {
  mountDialog,
  savedVersion,
  startCloudDialogs,
  unmountDialogs,
} from "@vease_tests/utils/cloud_dialogs_harness";
import AppOverlays from "@vease/components/Layout/AppOverlays.vue";
import { answerJson } from "@vease_tests/utils/cloud_projects_harness";
import type { projectBlob } from "@vease/utils/project_blob";
import type { useAuth } from "@vease/composables/auth";

vi.setConfig({ testTimeout: 10_000 });

vi.mock(import("@vease/composables/auth"), () => ({
  useAuth: vi.fn<typeof useAuth>(),
}));

vi.mock(import("@vease/utils/project_blob"), () => ({
  projectBlob: vi.fn<typeof projectBlob>(),
}));

describe("the overlays of the app", () => {
  beforeEach(() => {
    startCloudDialogs();
  });

  afterEach(() => {
    unmountDialogs();
    vi.unstubAllGlobals();
  });

  test.each<{ dialog: CloudDialog; title: string }>([
    { dialog: "open", title: "Open from cloud" },
    { dialog: "save", title: "Save to cloud" },
    { dialog: "share", title: "Share “Model”" },
    { dialog: "conflict", title: "This project was changed since you opened it" },
  ])("show the $dialog dialog of the cloud projects, named by its title", async (command) => {
    await mountDialog(AppOverlays);

    expect(document.body.querySelectorAll("[role='dialog']")).toHaveLength(0);

    answerJson({ projects: [], project: savedVersion(2) });
    useCloudProjectStore().shared = savedVersion(2);
    useCloudProjectStore().dialog = command.dialog;
    await flushPromises();
    const [dialog] = document.body.querySelectorAll("[role='dialog']");
    const titleId = dialog?.getAttribute("aria-labelledby");

    expect(document.querySelector(`[id="${titleId}"]`)?.textContent).toBe(command.title);
  });
});
