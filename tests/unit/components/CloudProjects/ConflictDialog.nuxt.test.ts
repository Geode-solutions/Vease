// Third party imports
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

// Local imports
import {
  ACCESS_LOST_MESSAGE,
  answerConflict,
  answerFailure,
  answerLater,
  answerUpload,
  click,
  feedback,
  find,
  isDisabled,
  lastBody,
  savedVersion,
  sentRoutes,
  startCloudDialogs,
  text,
  unmountDialogs,
} from "@vease_tests/utils/cloud_dialogs_harness";
import {
  NEWER,
  NEXT,
  SHOWN,
  newerVersion,
  openDialog,
} from "@vease_tests/utils/conflict_dialog_harness";
import { PROJECT_ID, answerJson } from "@vease_tests/utils/cloud_projects_harness";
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
const TERMS = "Please accept the terms of use";
const NOT_FOUND = 404;
const FORBIDDEN = 403;
const SERVER_ERROR = 500;

describe("cloud conflict dialog", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"], now: NOW });
    startCloudDialogs();
  });

  afterEach(() => {
    unmountDialogs();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  test("shows who saved the newer version and when, then allows replacing it", async () => {
    const answerInfo = answerLater();
    await openDialog();

    expect(isDisabled("cloudConflictReplace")).toBe(true);

    await answerInfo({ project: NEWER });

    expect(text("cloudConflictMessage")).toBe(
      "paul@client.example saved a newer version of “Model” 5 minutes ago. If you replace it, that version cannot be recovered.",
    );
    expect(isDisabled("cloudConflictReplace")).toBe(false);
  });

  test("replaces exactly the version shown", async () => {
    answerJson({ project: NEWER });
    await openDialog();
    answerUpload();
    answerJson({ project: savedVersion(NEXT) });
    await click("cloudConflictReplace");

    expect(lastBody()).toMatchObject({ projectId: PROJECT_ID, baseVersion: SHOWN });
    expect(useCloudProjectStore().current).toStrictEqual(savedVersion(NEXT));
    expect(useCloudProjectStore().dialog).toBeUndefined();
    expect(feedback()).toStrictEqual([
      { type: "success", description: "Project saved to the cloud" },
    ]);
  });

  test("a second conflict shows the version that came in between", async () => {
    answerJson({ project: NEWER });
    await openDialog();
    answerUpload();
    answerConflict();
    const answerInfo = answerLater();
    await click("cloudConflictReplace");

    expect(isDisabled("cloudConflictReplace")).toBe(true);

    await answerInfo({ project: newerVersion(NEXT, "anna@client.example") });

    expect(text("cloudConflictMessage")).toContain("anna@client.example");
    expect(feedback()).toStrictEqual([]);

    answerUpload();
    answerJson({ project: savedVersion(NEXT + 1) });
    await click("cloudConflictReplace");

    expect(lastBody()).toMatchObject({ baseVersion: NEXT });
  });

  test.each([
    {
      name: "the project is gone",
      arrange: (): void => {
        answerFailure(NOT_FOUND, "Project not found");
      },
    },
    {
      name: "the user only reads it",
      arrange: (): void => {
        answerJson({ project: { ...NEWER, level: "reader" } });
      },
    },
  ])("offers a new project only when $name", async ({ arrange }) => {
    arrange();
    await openDialog();

    expect(text("cloudConflictMessage")).toBe(ACCESS_LOST_MESSAGE);
    expect(find("cloudConflictReplace")).toBeUndefined();
    expect(find("cloudConflictCancel")).toBeDefined();
    expect(isDisabled("cloudConflictSaveAsNew")).toBe(false);
  });

  test("offers a new project only when the project is gone at the replacement", async () => {
    answerJson({ project: NEWER });
    await openDialog();
    answerUpload();
    answerFailure(NOT_FOUND, "Project not found");
    await click("cloudConflictReplace");

    expect(text("cloudConflictMessage")).toBe(ACCESS_LOST_MESSAGE);
    expect(find("cloudConflictReplace")).toBeUndefined();
  });

  test("a refused replacement shows the message of the API", async () => {
    answerJson({ project: NEWER });
    await openDialog();
    answerUpload();
    answerFailure(FORBIDDEN, TERMS);
    await click("cloudConflictReplace");

    expect(text("cloudConflictError")).toBe(TERMS);
    expect(isDisabled("cloudConflictSaveAsNew")).toBe(false);
  });

  test.each([
    { status: SERVER_ERROR, description: "Failed to read the project" },
    { status: FORBIDDEN, description: TERMS },
  ])("cannot replace a version it failed to show ($status)", async ({ status, description }) => {
    answerFailure(status, description);
    await openDialog();

    expect(text("cloudConflictError")).toBe(description);
    expect(isDisabled("cloudConflictReplace")).toBe(true);
  });

  test("another failure shows its message and can be tried again", async () => {
    answerJson({ project: NEWER });
    await openDialog();
    answerUpload();
    answerFailure(SERVER_ERROR, "Failed to save the project");
    await click("cloudConflictReplace");

    expect(text("cloudConflictError")).toBe("Failed to save the project");
    expect(useCloudProjectStore().dialog).toBe("conflict");
    expect(isDisabled("cloudConflictReplace")).toBe(false);
  });

  test("save as a new project asks for its name", async () => {
    answerJson({ project: NEWER });
    await openDialog();
    await click("cloudConflictSaveAsNew");

    expect(useCloudProjectStore().dialog).toBe("save");
    expect(sentRoutes()).toStrictEqual(["info"]);
  });

  test("cancel changes nothing", async () => {
    answerJson({ project: NEWER });
    await openDialog();
    await click("cloudConflictCancel");

    expect(useCloudProjectStore().dialog).toBeUndefined();
    expect(useCloudProjectStore().current).toStrictEqual(savedVersion(2));
    expect(sentRoutes()).toStrictEqual(["info"]);
    expect(feedback()).toStrictEqual([]);
  });
});
