// Third party imports
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { flushPromises } from "@vue/test-utils";

// Local imports
import {
  ACCESS_LOST_MESSAGE,
  CHANGED_MESSAGE,
  answerFailure,
  answerLater,
  answerUpload,
  click,
  clickOutside,
  exportLater,
  feedback,
  find,
  get,
  isDisabled,
  lastBody,
  mountDialog,
  pressEscape,
  savedVersion,
  sentRoutes,
  startCloudDialogs,
  text,
  unmountDialogs,
} from "@vease_tests/utils/cloud_dialogs_harness";
import SaveDialog from "@vease/components/CloudProjects/SaveDialog.vue";
import { answerJson } from "@vease_tests/utils/cloud_projects_harness";
import { projectBlob } from "@vease/utils/project_blob";
import type { useAuth } from "@vease/composables/auth";
import { useCloudProjectStore } from "@vease/stores/cloud_project";

vi.setConfig({ testTimeout: 10_000 });

vi.mock(import("@vease/composables/auth"), () => ({
  useAuth: vi.fn<typeof useAuth>(),
}));

vi.mock(import("@vease/utils/project_blob"), () => ({
  projectBlob: vi.fn<typeof projectBlob>(),
}));

const FORBIDDEN = 403;
const MAX_LENGTH = 100;
const LIMIT_REACHED = "You have reached the limit of 5 cloud projects";

function nameInput(): HTMLInputElement {
  const input = get("cloudSaveName").querySelector("input");
  if (input === null) {
    throw new Error("No name input");
  }
  return input;
}

async function typeName(name: string): Promise<void> {
  const input = nameInput();
  input.value = name;
  input.dispatchEvent(new Event("input"));
  await flushPromises();
}

// What Enter does in the name
async function submitForm(): Promise<void> {
  get("cloudSaveForm").dispatchEvent(new Event("submit", { cancelable: true }));
  await flushPromises();
}

async function openDialog(): Promise<void> {
  useCloudProjectStore().dialog = "save";
  await mountDialog(SaveDialog);
}

describe("save to cloud dialog", () => {
  beforeEach(() => {
    startCloudDialogs();
  });

  afterEach(() => {
    unmountDialogs();
    vi.unstubAllGlobals();
  });

  test("creates a project of the trimmed name and links it", async () => {
    await openDialog();

    expect(nameInput().value).toBe("");

    await typeName("  Basin  ");
    answerUpload();
    answerJson({ project: savedVersion(1) });
    await click("cloudSaveSubmit");

    expect(lastBody()).toMatchObject({ name: "Basin" });
    expect(useCloudProjectStore().current).toStrictEqual(savedVersion(1));
    expect(useCloudProjectStore().dialog).toBeUndefined();
    expect(feedback()).toStrictEqual([
      { type: "success", description: "Project saved to the cloud" },
    ]);
  });

  test("is prefilled with the name of the cloud project", async () => {
    useCloudProjectStore().setCurrent({ ...savedVersion(2), level: "reader" });
    await openDialog();

    expect(nameInput().value).toBe("Model");
    expect(isDisabled("cloudSaveSubmit")).toBe(false);
  });

  test("enter submits", async () => {
    await openDialog();
    await typeName("Basin");
    answerUpload();
    answerJson({ project: savedVersion(1) });
    await submitForm();

    expect(sentRoutes()).toStrictEqual(["upload", "upload", "create"]);
  });

  test.each(["", "   ", "a".repeat(MAX_LENGTH + 1)])("refuses the name '%s'", async (name) => {
    await openDialog();
    await typeName(name);

    expect(isDisabled("cloudSaveSubmit")).toBe(true);

    await submitForm();

    expect(projectBlob).not.toHaveBeenCalled();
  });

  test.each(["a", `  ${"a".repeat(MAX_LENGTH)}  `])("accepts the name '%s'", async (name) => {
    await openDialog();
    await typeName(name);

    expect(isDisabled("cloudSaveSubmit")).toBe(false);
  });

  test("a failure shows its message, keeping the dialog and the name", async () => {
    await openDialog();
    await typeName("Basin");
    answerUpload();
    answerFailure(FORBIDDEN, LIMIT_REACHED);
    await click("cloudSaveSubmit");

    expect(text("cloudSaveError")).toBe(LIMIT_REACHED);
    expect(nameInput().value).toBe("Basin");
    expect(useCloudProjectStore().dialog).toBe("save");
    expect(isDisabled("cloudSaveSubmit")).toBe(false);
    expect(feedback()).toStrictEqual([]);
  });

  test("a load started during the export sends nothing", async () => {
    await openDialog();
    await typeName("Basin");
    const endExport = exportLater();
    await click("cloudSaveSubmit");
    await useCloudProjectStore().trackLoad(async () => {
      await Promise.resolve();
    });
    await endExport();

    expect(sentRoutes()).toStrictEqual([]);
    expect(text("cloudSaveError")).toBe(CHANGED_MESSAGE);
  });

  test("a failure after the dialog was closed shows in the feedback", async () => {
    await openDialog();
    await typeName("Basin");
    answerUpload();
    const answerCreate = answerLater();
    await click("cloudSaveSubmit");
    useCloudProjectStore().forgetAccount();
    await answerCreate({ description: LIMIT_REACHED }, FORBIDDEN);

    expect(feedback()).toStrictEqual([{ type: "error", description: LIMIT_REACHED }]);
  });

  test("explains a lost access once", async () => {
    useCloudProjectStore().saveNotice = ACCESS_LOST_MESSAGE;
    await openDialog();

    expect(text("cloudSaveNotice")).toBe(ACCESS_LOST_MESSAGE);

    await click("cloudSaveCancel");
    useCloudProjectStore().dialog = "save";
    await flushPromises();

    expect(find("cloudSaveNotice")).toBeUndefined();
  });

  test.each([
    { name: "escape", close: pressEscape },
    { name: "a click outside", close: clickOutside },
  ])("$name closes it, except while it saves", async ({ close }) => {
    const store = useCloudProjectStore();
    await openDialog();
    await typeName("Basin");
    answerUpload();
    const answerCreate = answerLater();
    await click("cloudSaveSubmit");
    await close();

    expect(store.dialog).toBe("save");
    expect(isDisabled("cloudSaveCancel")).toBe(true);

    await answerCreate({ description: LIMIT_REACHED }, FORBIDDEN);
    await close();

    expect(store.dialog).toBeUndefined();
  });
});
