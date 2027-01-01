// Third party imports
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

// Local imports
import {
  CHANGED_MESSAGE,
  CONFLICT_MESSAGE,
  answerLater,
  answerUpload,
  click,
  exportLater,
  feedback,
  find,
  isDisabled,
  lastBody,
  mountDialog,
  savedVersion,
  sentRoutes,
  startCloudDialogs,
  text,
  unmountDialogs,
} from "@vease_tests/utils/cloud_dialogs_harness";
import {
  NEWER,
  NEXT,
  loadBehind,
  newerVersion,
  openDialog,
} from "@vease_tests/utils/conflict_dialog_harness";
import { PROJECT_ID, answerJson } from "@vease_tests/utils/cloud_projects_harness";
import ConflictDialog from "@vease/components/CloudProjects/ConflictDialog.vue";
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

const NOW = new Date("2026-12-28T10:05:00.000Z");
const NOT_OPEN_MESSAGE = "“Model” is no longer the open project, so it cannot be replaced.";
const CONFLICT = 409;
const SERVER_ERROR = 500;

describe("cloud conflict dialog while the open project changes", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"], now: NOW });
    startCloudDialogs();
  });

  afterEach(() => {
    unmountDialogs();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  // The API forgets the address of a closed account
  test("shows a newer version saved by a closed account", async () => {
    answerJson({ project: { ...NEWER, updatedByEmail: "" } });
    await openDialog();

    expect(text("cloudConflictMessage")).toMatch(/^Someone saved a newer version of “Model”/u);
  });

  test("another project opened behind the dialog cannot replace this one", async () => {
    answerJson({ project: NEWER });
    await openDialog();
    await loadBehind({ ...savedVersion(1), id: "other" });

    expect(text("cloudConflictError")).toBe(NOT_OPEN_MESSAGE);
    expect(find("cloudConflictReplace")).toBeUndefined();
    expect(isDisabled("cloudConflictSaveAsNew")).toBe(false);
  });

  test("another project open since before the dialog cannot replace this one", async () => {
    const store = useCloudProjectStore();
    store.setCurrent({ ...savedVersion(1), id: "other" });
    store.conflict = savedVersion(2);
    store.dialog = "conflict";
    answerJson({ project: NEWER });
    await mountDialog(ConflictDialog);

    expect(lastBody()).toStrictEqual({ projectId: PROJECT_ID });
    expect(text("cloudConflictError")).toBe(NOT_OPEN_MESSAGE);
    expect(find("cloudConflictReplace")).toBeUndefined();
  });

  test("the same project opened again behind the dialog can replace after a refresh", async () => {
    answerJson({ project: NEWER });
    await openDialog();
    await loadBehind(savedVersion(3));
    answerJson({ project: newerVersion(NEXT, "anna@client.example") });
    await click("cloudConflictReplace");

    expect(sentRoutes()).toStrictEqual(["info", "info"]);
    expect(text("cloudConflictError")).toBe(CHANGED_MESSAGE);
    expect(text("cloudConflictMessage")).toContain("anna@client.example");

    answerUpload();
    answerJson({ project: savedVersion(NEXT + 1) });
    await click("cloudConflictReplace");

    expect(lastBody()).toMatchObject({ projectId: PROJECT_ID, baseVersion: NEXT });
    expect(useCloudProjectStore().dialog).toBeUndefined();
  });

  test("a load started during the export sends nothing", async () => {
    answerJson({ project: NEWER });
    await openDialog();
    const endExport = exportLater();
    await click("cloudConflictReplace");
    await loadBehind();
    answerJson({ project: NEWER });
    await endExport();

    expect(sentRoutes()).toStrictEqual(["info", "info"]);
    expect(text("cloudConflictError")).toBe(NOT_OPEN_MESSAGE);
  });

  test.each([
    { status: SERVER_ERROR, description: "Failed to save the project" },
    { status: CONFLICT, description: CONFLICT_MESSAGE },
  ])(
    "a failure ($status) after the dialog was closed shows in the feedback",
    async ({ status, description }) => {
      answerJson({ project: NEWER });
      await openDialog();
      answerUpload();
      const answerSave = answerLater();
      await click("cloudConflictReplace");
      useCloudProjectStore().forgetAccount();
      await answerSave({ description }, status);

      expect(feedback()).toStrictEqual([{ type: "error", description }]);
      expect(sentRoutes()).toStrictEqual(["info", "upload", "upload", "save"]);
    },
  );
});
