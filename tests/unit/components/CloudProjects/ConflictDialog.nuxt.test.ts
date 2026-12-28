// Third party imports
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { flushPromises } from "@vue/test-utils";

// Local imports
import {
  ACCESS_LOST_MESSAGE,
  CHANGED_MESSAGE,
  answerConflict,
  answerFailure,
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
import { PROJECT_ID, answerJson } from "@vease_tests/utils/cloud_projects_harness";
import type { CloudProject } from "@vease/composables/cloud_projects";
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
const SHOWN = 5;
const NEXT = 6;
const NOT_FOUND = 404;
const FORBIDDEN = 403;
const SERVER_ERROR = 500;

function newerVersion(version: number, updatedByEmail: string): CloudProject {
  return { ...savedVersion(version), updatedByEmail };
}

const NEWER = newerVersion(SHOWN, "paul@client.example");

// The open project is version 2, a newer one is in the cloud
async function openDialog(): Promise<void> {
  const store = useCloudProjectStore();
  store.setCurrent(savedVersion(2));
  store.dialog = "conflict";
  await mountDialog(ConflictDialog);
}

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
      "paul@client.example saved a newer version 5 minutes ago. If you replace it, that version cannot be recovered.",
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

  test("offers a new project only when the replacement is refused", async () => {
    answerJson({ project: NEWER });
    await openDialog();
    answerUpload();
    answerFailure(FORBIDDEN, "You cannot save this project");
    await click("cloudConflictReplace");

    expect(text("cloudConflictMessage")).toBe(ACCESS_LOST_MESSAGE);
    expect(find("cloudConflictReplace")).toBeUndefined();
  });

  test("cannot replace a version it failed to show", async () => {
    answerFailure(SERVER_ERROR, "Failed to read the project");
    await openDialog();

    expect(text("cloudConflictError")).toBe("Failed to read the project");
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

  test("another project opened behind the dialog cannot replace the version shown", async () => {
    answerJson({ project: NEWER });
    await openDialog();
    await useCloudProjectStore().trackLoad(
      async () => {
        await Promise.resolve();
      },
      { ...savedVersion(1), id: "other" },
    );
    await flushPromises();

    expect(text("cloudConflictError")).toBe(CHANGED_MESSAGE);
    expect(isDisabled("cloudConflictReplace")).toBe(true);
  });

  test("the same project opened again behind the dialog sends nothing", async () => {
    answerJson({ project: NEWER });
    await openDialog();
    await useCloudProjectStore().trackLoad(async () => {
      await Promise.resolve();
    }, savedVersion(3));
    await flushPromises();
    await click("cloudConflictReplace");

    expect(sentRoutes()).toStrictEqual(["info"]);
    expect(text("cloudConflictError")).toBe(CHANGED_MESSAGE);
  });

  test("a load started during the export sends nothing", async () => {
    answerJson({ project: NEWER });
    await openDialog();
    const endExport = exportLater();
    await click("cloudConflictReplace");
    await useCloudProjectStore().trackLoad(async () => {
      await Promise.resolve();
    });
    await endExport();

    expect(sentRoutes()).toStrictEqual(["info"]);
    expect(text("cloudConflictError")).toBe(CHANGED_MESSAGE);
  });
});
