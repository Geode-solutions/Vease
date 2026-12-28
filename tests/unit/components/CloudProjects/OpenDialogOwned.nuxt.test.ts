// Third party imports
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { Status } from "@ogw_front/utils/status";
import { flushPromises } from "@vue/test-utils";
import { useInfraStore } from "@ogw_front/stores/infra";

// Local imports
import {
  COMPANY,
  MINE,
  SHARED,
  openDialogWith,
} from "@vease_tests/utils/open_cloud_dialog_harness";
import { PROJECT_ID, answerJson } from "@vease_tests/utils/cloud_projects_harness";
import {
  answerFailure,
  answerLater,
  click,
  feedback,
  find,
  isDisabled,
  lastBody,
  pressEscape,
  savedVersion,
  sentRoutes,
  startCloudDialogs,
  text,
  unmountDialogs,
} from "@vease_tests/utils/cloud_dialogs_harness";
import { button, press, settleDialogs } from "@vease_tests/utils/share_dialog_harness";
import { mockOpenProject } from "@vease_tests/utils/open_project_harness";
import type { projectBlob } from "@vease/utils/project_blob";
import type { useAuth } from "@vease/composables/auth";
import { useCloudProjectStore } from "@vease/stores/cloud_project";
import type { useOpenProject } from "@vease/composables/open_project";

vi.setConfig({ testTimeout: 10_000 });

vi.mock(import("@vease/composables/auth"), () => ({
  useAuth: vi.fn<typeof useAuth>(),
}));

vi.mock(import("@vease/utils/project_blob"), () => ({
  projectBlob: vi.fn<typeof projectBlob>(),
}));

vi.mock(import("@vease/composables/open_project"), () => ({
  useOpenProject: vi.fn<typeof useOpenProject>(),
}));

const SERVER_ERROR = 500;
const DELETE_MESSAGE =
  "Everyone loses access and the project cannot be recovered. Copies already imported stay.";

describe("the owned projects of the open from cloud dialog", () => {
  beforeEach(() => {
    startCloudDialogs();
    mockOpenProject();
  });

  afterEach(() => {
    unmountDialogs();
    vi.unstubAllGlobals();
  });

  test.each([
    { tab: "cloudOpenTabPerson", project: { ...SHARED, level: "editor" } },
    { tab: "cloudOpenTabCompany", project: { ...COMPANY, level: "reader" } },
  ])("$tab offers neither to share nor to delete", async ({ tab, project }) => {
    await openDialogWith([project]);
    await click(tab);

    expect(find("cloudProjectImport")).toBeDefined();
    expect(find("cloudProjectShare")).toBeUndefined();
    expect(find("cloudProjectDelete")).toBeUndefined();
  });

  test("shares the project of the row, not the open one", async () => {
    const store = useCloudProjectStore();
    store.setCurrent({ ...savedVersion(2), id: "other" });
    await openDialogWith([MINE]);
    await press("Share Model");

    expect(store.dialog).toBe("share");
    expect(store.shared).toStrictEqual(MINE);
  });

  test("deletes once confirmed, then lists again", async () => {
    await openDialogWith([MINE]);
    await press("Delete Model");

    expect(text("cloudConfirmTitle")).toBe("Delete “Model”?");
    expect(text("cloudConfirmMessage")).toBe(DELETE_MESSAGE);
    expect(sentRoutes()).toStrictEqual(["list"]);

    answerJson({});
    answerJson({ projects: [] });
    await click("cloudConfirmSubmit");

    expect(find("cloudConfirmMessage")).toBeUndefined();
    expect(text("cloudOpenEmpty")).toBe("You have no cloud projects yet");
  });

  test("a running delete keeps the dialog open and the other actions disabled", async () => {
    await openDialogWith([MINE]);
    await press("Delete Model");
    const answerDelete = answerLater();
    await click("cloudConfirmSubmit");

    expect(lastBody()).toStrictEqual({ projectId: PROJECT_ID });
    expect(isDisabled("cloudDialogClose")).toBe(true);
    expect(button("Share Model").disabled).toBe(true);

    answerJson({ projects: [] });
    await answerDelete({});

    expect(sentRoutes()).toStrictEqual(["list", "delete", "list"]);
    expect(isDisabled("cloudDialogClose")).toBe(false);
  });

  test("pressing Escape gives up deleting and leaves the dialog open", async () => {
    await openDialogWith([MINE]);
    await press("Delete Model");
    await settleDialogs();
    await pressEscape();

    expect(find("cloudConfirmMessage")).toBeUndefined();
    expect(useCloudProjectStore().dialog).toBe("open");
    expect(sentRoutes()).toStrictEqual(["list"]);
  });

  test.each([
    { which: "the open project", openId: PROJECT_ID, expected: undefined },
    { which: "another project", openId: "other", expected: "other" },
  ])("deleting $which leaves $expected linked", async ({ openId, expected }) => {
    const store = useCloudProjectStore();
    store.setCurrent({ ...savedVersion(2), id: openId });
    await openDialogWith([MINE]);
    await press("Delete Model");
    answerJson({});
    answerJson({ projects: [] });
    await click("cloudConfirmSubmit");

    expect(store.current?.id).toBe(expected);
  });

  test("deleting the open project keeps its data on screen", async () => {
    const openProject = mockOpenProject();
    useCloudProjectStore().setCurrent(savedVersion(2));
    await openDialogWith([MINE]);
    await press("Delete Model");
    answerJson({});
    answerJson({ projects: [] });
    await click("cloudConfirmSubmit");

    // No load and no request but the ones of the cloud projects: nothing is reset
    expect(openProject).not.toHaveBeenCalled();
    expect(sentRoutes()).toStrictEqual(["list", "delete", "list"]);
  });

  test("a failed delete shows the message and changes nothing", async () => {
    const store = useCloudProjectStore();
    store.setCurrent(savedVersion(2));
    await openDialogWith([MINE]);
    await press("Delete Model");
    answerFailure(SERVER_ERROR, "Failed to delete the project");
    await click("cloudConfirmSubmit");

    expect(text("cloudOpenError")).toBe("Failed to delete the project");
    expect(text("cloudProjectRow")).toContain("Model");
    expect(store.current).toStrictEqual(savedVersion(2));
  });

  test("a delete failing after an account change shows in the feedback", async () => {
    await openDialogWith([MINE]);
    await press("Delete Model");
    const answerDelete = answerLater();
    await click("cloudConfirmSubmit");
    useCloudProjectStore().forgetAccount();
    await flushPromises();
    await answerDelete({ description: "Failed to delete the project" }, SERVER_ERROR);

    expect(sentRoutes()).toStrictEqual(["list", "delete"]);
    expect(feedback()).toStrictEqual([
      { type: "error", description: "Failed to delete the project" },
    ]);
  });

  test("cannot share or delete during an import", async () => {
    await openDialogWith([MINE]);
    answerLater();
    await click("cloudProjectImport");

    expect(button("Share Model").disabled).toBe(true);
    expect(button("Delete Model").disabled).toBe(true);
  });

  test("can share and delete while the microservices are disconnected", async () => {
    useInfraStore().register_microservice({
      $id: "back",
      status: Status.NOT_CONNECTED,
      connect: vi.fn<() => void>(),
    });
    await openDialogWith([MINE]);

    expect(button("Share Model").disabled).toBe(false);
    expect(button("Delete Model").disabled).toBe(false);
  });
});
