// Third party imports
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { flushPromises } from "@vue/test-utils";

// Local imports
import { MINE, openDialogWith } from "@vease_tests/utils/open_cloud_dialog_harness";
import {
  answerFailure,
  answerLater,
  click,
  feedback,
  find,
  savedVersion,
  sentRoutes,
  startCloudDialogs,
  text,
  unmountDialogs,
} from "@vease_tests/utils/cloud_dialogs_harness";
import { answerJson } from "@vease_tests/utils/cloud_projects_harness";
import { press } from "@vease_tests/utils/share_dialog_harness";
import type { projectBlob } from "@vease/utils/project_blob";
import type { useAuth } from "@vease/composables/auth";
import { useCloudProjectStore } from "@vease/stores/cloud_project";

vi.setConfig({ testTimeout: 10_000 });

vi.mock(import("@vease/composables/auth"), () => ({
  useAuth: vi.fn<typeof useAuth>(),
}));

vi.mock(import("@vease/utils/project_blob"), () => ({
  projectBlob: vi.fn<typeof projectBlob>(),
}));

const NOT_FOUND = 404;
const DELETED = { type: "success", description: "The project was deleted from the cloud" };

describe("the outcome of a delete from the cloud", () => {
  beforeEach(() => {
    startCloudDialogs();
  });

  afterEach(() => {
    unmountDialogs();
    vi.unstubAllGlobals();
  });

  test("is confirmed", async () => {
    await openDialogWith([MINE]);
    await press("Delete Model");
    answerJson({});
    answerJson({ projects: [] });
    await click("cloudConfirmSubmit");

    expect(feedback()).toStrictEqual([DELETED]);
  });

  test("a project already deleted counts as deleted", async () => {
    const store = useCloudProjectStore();
    store.setCurrent(savedVersion(2));
    await openDialogWith([MINE]);
    await press("Delete Model");
    answerFailure(NOT_FOUND, "Project not found");
    answerJson({ projects: [] });
    await click("cloudConfirmSubmit");

    expect(store.current).toBeUndefined();
    expect(sentRoutes()).toStrictEqual(["list", "delete", "list"]);
    expect(text("cloudOpenEmpty")).toBe("You have no cloud projects yet");
    expect(find("cloudOpenError")).toBeUndefined();
    expect(feedback()).toStrictEqual([DELETED]);
  });

  test("is confirmed once after an account change", async () => {
    await openDialogWith([MINE]);
    await press("Delete Model");
    const answerDelete = answerLater();
    await click("cloudConfirmSubmit");
    useCloudProjectStore().forgetAccount();
    await flushPromises();
    await answerDelete({});

    expect(sentRoutes()).toStrictEqual(["list", "delete"]);
    expect(feedback()).toStrictEqual([DELETED]);
  });
});
