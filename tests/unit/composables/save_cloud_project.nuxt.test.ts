// Third party imports
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { flushPromises } from "@vue/test-utils";

// Local imports
import {
  ACCESS_LOST_MESSAGE,
  CHANGED_MESSAGE,
  CONFLICT_MESSAGE,
  answerConflict,
  answerFailure,
  answerLater,
  answerUpload,
  exportLater,
  feedback,
  lastBody,
  savedVersion,
  sentRoutes,
  startCloudDialogs,
} from "@vease_tests/utils/cloud_dialogs_harness";
import { PROJECT_ID } from "@vease_tests/utils/cloud_projects_harness";
import type { projectBlob } from "@vease/utils/project_blob";
import type { useAuth } from "@vease/composables/auth";
import { useBackStore } from "@ogw_front/stores/back";
import { useCloudProjectStore } from "@vease/stores/cloud_project";
import { useSaveCloudProject } from "@vease/composables/save_cloud_project";

vi.setConfig({ testTimeout: 10_000 });

vi.mock(import("@vease/composables/auth"), () => ({
  useAuth: vi.fn<typeof useAuth>(),
}));

vi.mock(import("@vease/utils/project_blob"), () => ({
  projectBlob: vi.fn<typeof projectBlob>(),
}));

const FORBIDDEN = 403;
const NOT_FOUND = 404;
const CONFLICT = 409;
const SERVER_ERROR = 500;
const TERMS = "Please accept the terms of use";
const SAVED = { type: "success", description: "Project saved to the cloud" };

async function loadOther(): Promise<void> {
  await useCloudProjectStore().trackLoad(async () => {
    await Promise.resolve();
  });
}

describe("saving the open project to the cloud", () => {
  beforeEach(() => {
    startCloudDialogs();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  test("asks for a name when the project is not in the cloud", async () => {
    await useSaveCloudProject().saveOpenProject();

    expect(useCloudProjectStore().dialog).toBe("save");
    expect(sentRoutes()).toStrictEqual([]);
  });

  test("asks for a name when the user only reads the cloud project", async () => {
    useCloudProjectStore().setCurrent({ ...savedVersion(2), level: "reader" });
    await useSaveCloudProject().saveOpenProject();

    expect(useCloudProjectStore().dialog).toBe("save");
    expect(sentRoutes()).toStrictEqual([]);
  });

  test.each(["editor", "owner"] as const)("saves directly as %s", async (level) => {
    const store = useCloudProjectStore();
    store.setCurrent({ ...savedVersion(2), level });
    answerUpload();
    const answerSave = answerLater();
    const saving = useSaveCloudProject().saveOpenProject();
    await flushPromises();
    await answerSave({ project: savedVersion(3) });
    await saving;

    expect(lastBody()).toMatchObject({ projectId: PROJECT_ID, baseVersion: 2 });
    expect(store.current).toStrictEqual(savedVersion(3));
    expect(store.dialog).toBeUndefined();
    expect(feedback()).toStrictEqual([SAVED]);
  });

  test("shows the progress bar of the app while it runs", async () => {
    const store = useCloudProjectStore();
    store.setCurrent(savedVersion(2));
    answerUpload();
    const answerSave = answerLater();
    const saving = useSaveCloudProject().saveOpenProject();
    await flushPromises();

    expect(store.saving).toBe(true);
    expect(useBackStore().is_busy).toBe(true);

    await answerSave({ project: savedVersion(3) });
    await saving;

    expect(store.saving).toBe(false);
    expect(useBackStore().is_busy).toBe(false);
  });

  test("runs one save at a time", async () => {
    useCloudProjectStore().setCurrent(savedVersion(2));
    const endExport = exportLater();
    const { saveOpenProject, createProject } = useSaveCloudProject();
    const first = saveOpenProject();
    await saveOpenProject();

    await expect(createProject("Other")).resolves.toBe(false);

    answerUpload();
    const answerSave = answerLater();
    await endExport();
    await answerSave({ project: savedVersion(3) });
    await first;

    expect(sentRoutes()).toStrictEqual(["upload", "upload", "save"]);
  });

  test("a load started during the export sends nothing", async () => {
    const store = useCloudProjectStore();
    store.setCurrent(savedVersion(2));
    const endExport = exportLater();
    const saving = useSaveCloudProject().saveOpenProject();
    await loadOther();
    await endExport();
    await saving;

    expect(sentRoutes()).toStrictEqual([]);
    expect(store.current).toBeUndefined();
    expect(store.dialog).toBeUndefined();
    expect(feedback()).toStrictEqual([{ type: "error", description: CHANGED_MESSAGE }]);
  });

  test("an account change during the export sends nothing", async () => {
    useCloudProjectStore().setCurrent(savedVersion(2));
    const endExport = exportLater();
    const saving = useSaveCloudProject().saveOpenProject();
    useCloudProjectStore().forgetAccount();
    await endExport();
    await saving;

    expect(sentRoutes()).toStrictEqual([]);
    expect(feedback()).toStrictEqual([{ type: "error", description: CHANGED_MESSAGE }]);
  });

  test("a load started after the upload does not link the saved project", async () => {
    useCloudProjectStore().setCurrent(savedVersion(2));
    answerUpload();
    const answerSave = answerLater();
    const saving = useSaveCloudProject().saveOpenProject();
    await flushPromises();
    await loadOther();
    await answerSave({ project: savedVersion(3) });
    await saving;

    expect(sentRoutes()).toStrictEqual(["upload", "upload", "save"]);
    expect(useCloudProjectStore().current).toBeUndefined();
    expect(feedback()).toStrictEqual([SAVED]);
  });

  test("a conflict opens its dialog, without any error", async () => {
    const store = useCloudProjectStore();
    store.setCurrent(savedVersion(2));
    answerUpload();
    answerConflict();
    await useSaveCloudProject().saveOpenProject();

    expect(store.dialog).toBe("conflict");
    expect(store.conflict).toStrictEqual(savedVersion(2));
    expect(store.current).toStrictEqual(savedVersion(2));
    expect(feedback()).toStrictEqual([]);
  });

  test("a conflict on a project no longer open only shows its error", async () => {
    const store = useCloudProjectStore();
    store.setCurrent(savedVersion(2));
    answerUpload();
    const answerSave = answerLater();
    const saving = useSaveCloudProject().saveOpenProject();
    await flushPromises();
    await loadOther();
    await answerSave({ description: CONFLICT_MESSAGE }, CONFLICT);
    await saving;

    expect(store.dialog).toBeUndefined();
    expect(feedback()).toStrictEqual([{ type: "error", description: CONFLICT_MESSAGE }]);
  });

  // Every 403 has the same shape: only the message of the API says which one it is
  test.each([
    { status: FORBIDDEN, description: TERMS, notice: TERMS },
    { status: NOT_FOUND, description: "Project not found", notice: ACCESS_LOST_MESSAGE },
  ])(
    "a refused save ($status) offers to save as a new project",
    async ({ status, description, notice }) => {
      const store = useCloudProjectStore();
      store.setCurrent(savedVersion(2));
      answerUpload();
      answerFailure(status, description);
      await useSaveCloudProject().saveOpenProject();

      expect(store.dialog).toBe("save");
      expect(store.saveNotice).toBe(notice);
      expect(feedback()).toStrictEqual([]);
    },
  );

  test("any other failure shows one error", async () => {
    const store = useCloudProjectStore();
    store.setCurrent(savedVersion(2));
    answerUpload();
    answerFailure(SERVER_ERROR, "Failed to save the project");
    await useSaveCloudProject().saveOpenProject();

    expect(store.dialog).toBeUndefined();
    expect(store.saving).toBe(false);
    expect(useBackStore().is_busy).toBe(false);
    expect(feedback()).toStrictEqual([
      { type: "error", description: "Failed to save the project" },
    ]);
  });
});
