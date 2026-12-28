// Third party imports
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { Status } from "@ogw_front/utils/status";
import { flushPromises } from "@vue/test-utils";
import { useFeedbackStore } from "@ogw_front/stores/feedback";
import { useInfraStore } from "@ogw_front/stores/infra";

// Local imports
import { MINE, openDialogWith } from "@vease_tests/utils/open_cloud_dialog_harness";
import {
  SIGNED_UPLOAD_URL,
  answerFile,
  answerJson,
} from "@vease_tests/utils/cloud_projects_harness";
import {
  answerFailure,
  answerLater,
  answerUpload,
  click,
  feedback,
  find,
  findAll,
  isDisabled,
  pressEscape,
  savedVersion,
  sentRoutes,
  startCloudDialogs,
  text,
  unmountDialogs,
} from "@vease_tests/utils/cloud_dialogs_harness";
import { mockOpenProject } from "@vease_tests/utils/open_project_harness";
import type { projectBlob } from "@vease/utils/project_blob";
import type { useAuth } from "@vease/composables/auth";
import { useCloudProjectStore } from "@vease/stores/cloud_project";
import type { useOpenProject } from "@vease/composables/open_project";
import { useSaveCloudProject } from "@vease/composables/save_cloud_project";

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

const NOT_FOUND = 404;
const CONFLICT = 409;
const SERVER_ERROR = 500;

function answerDownload(): void {
  answerJson({ url: SIGNED_UPLOAD_URL, project: MINE });
  answerFile("content");
}

async function reopenAsNextAccount(): Promise<void> {
  useCloudProjectStore().forgetAccount();
  await flushPromises();
  answerJson({ projects: [] });
  useCloudProjectStore().dialog = "open";
  await flushPromises();
}

describe("importing from the cloud", () => {
  let openProject = mockOpenProject();

  beforeEach(() => {
    startCloudDialogs();
    openProject = mockOpenProject();
  });

  afterEach(() => {
    unmountDialogs();
    vi.unstubAllGlobals();
  });

  test("import opens the downloaded project and closes", async () => {
    openProject.mockResolvedValue(true);
    await openDialogWith([MINE]);
    answerDownload();
    await click("cloudProjectImport");

    expect(sentRoutes()).toStrictEqual(["list", "download", "upload"]);

    // oxlint-disable-next-line no-unsafe-assignment -- expect.objectContaining() is typed as any by vitest
    const file: File = expect.objectContaining({ name: "Model.vease" });

    expect(openProject).toHaveBeenCalledExactlyOnceWith(file, MINE);
    expect(useCloudProjectStore().dialog).toBeUndefined();
  });

  test("stays open without a message when the project is not opened", async () => {
    openProject.mockResolvedValue(false);
    await openDialogWith([MINE]);
    answerDownload();
    await click("cloudProjectImport");

    expect(useCloudProjectStore().dialog).toBe("open");
    expect(find("cloudOpenError")).toBeUndefined();
    expect(isDisabled("cloudProjectImport")).toBe(false);
  });

  test("a failed download shows one message and stays open", async () => {
    await openDialogWith([MINE]);
    answerFailure(SERVER_ERROR, "Failed to download the project");
    await click("cloudProjectImport");

    expect(text("cloudOpenError")).toBe("Failed to download the project");
    expect(openProject).not.toHaveBeenCalled();
    expect(useCloudProjectStore().dialog).toBe("open");
    expect(feedback()).toStrictEqual([]);
  });

  test("a rejected load shows one message", async () => {
    openProject.mockRejectedValue(new Error("[POST] /import_project: 500"));
    await openDialogWith([MINE]);
    answerDownload();
    await click("cloudProjectImport");

    expect(text("cloudOpenError")).toBe("The project could not be opened");
    expect(feedback()).toStrictEqual([]);
    expect(useCloudProjectStore().dialog).toBe("open");
  });

  test("a rejected load already reported adds no message", async () => {
    openProject.mockImplementation(async () => {
      await Promise.resolve();
      useFeedbackStore().add_error(SERVER_ERROR, "/import_project", "Error", "Import failed");
      throw new Error("Import failed");
    });
    await openDialogWith([MINE]);
    answerDownload();
    await click("cloudProjectImport");

    expect(find("cloudOpenError")).toBeUndefined();
    expect(feedback()).toHaveLength(1);
  });

  test("runs one import at a time, and cannot be closed meanwhile", async () => {
    await openDialogWith([MINE, { ...MINE, id: "other" }]);
    answerLater();
    const [first, second] = findAll("cloudProjectImport");
    first?.click();
    second?.click();
    await flushPromises();

    expect(sentRoutes()).toStrictEqual(["list", "download"]);
    expect(
      findAll("cloudProjectImport").map((button) => button.hasAttribute("disabled")),
    ).toStrictEqual([true, true]);

    await pressEscape();

    expect(useCloudProjectStore().dialog).toBe("open");
    expect(isDisabled("cloudDialogClose")).toBe(true);
  });

  test("cannot import while the microservices are disconnected", async () => {
    useInfraStore().register_microservice({
      $id: "back",
      status: Status.NOT_CONNECTED,
      connect: vi.fn<() => void>(),
    });
    await openDialogWith([MINE]);

    expect(isDisabled("cloudProjectImport")).toBe(true);
  });

  test("an account change during the download stops silently", async () => {
    await openDialogWith([MINE]);
    const answerUrl = answerLater();
    await click("cloudProjectImport");
    useCloudProjectStore().forgetAccount();
    answerFile("content");
    await answerUrl({ url: SIGNED_UPLOAD_URL, project: MINE });

    expect(openProject).not.toHaveBeenCalled();
    expect(feedback()).toStrictEqual([]);
  });

  test.each([
    { status: CONFLICT, description: "This project was changed since you opened it" },
    { status: NOT_FOUND, description: "Project not found" },
  ])(
    "a direct save failing ($status) meanwhile leaves the dialog in place",
    async ({ status, description }) => {
      const store = useCloudProjectStore();
      store.setCurrent(savedVersion(2));
      answerUpload();
      const answerSave = answerLater();
      const saving = useSaveCloudProject().saveOpenProject();
      await flushPromises();
      await openDialogWith([MINE]);
      const answerUrl = answerLater();
      await click("cloudProjectImport");
      await answerSave({ description }, status);
      await saving;

      expect(store.dialog).toBe("open");
      expect(feedback()).toStrictEqual([{ type: "error", description }]);

      await answerUrl({ description: "Failed to download the project" }, SERVER_ERROR);

      expect(text("cloudOpenError")).toBe("Failed to download the project");
    },
  );

  test("an import ending after an account change leaves the next dialog as is", async () => {
    const opening = Promise.withResolvers<boolean>();
    openProject.mockReturnValue(opening.promise);
    await openDialogWith([MINE]);
    answerDownload();
    await click("cloudProjectImport");
    await reopenAsNextAccount();
    opening.resolve(true);
    await flushPromises();

    expect(useCloudProjectStore().dialog).toBe("open");
  });

  test("an import failing after an account change shows in the feedback", async () => {
    const opening = Promise.withResolvers<boolean>();
    openProject.mockReturnValue(opening.promise);
    await openDialogWith([MINE]);
    answerDownload();
    await click("cloudProjectImport");
    await reopenAsNextAccount();
    opening.reject(new Error("load failed"));
    await flushPromises();

    expect(find("cloudOpenError")).toBeUndefined();
    expect(feedback()).toStrictEqual([
      { type: "error", description: "The project could not be opened" },
    ]);
  });
});
