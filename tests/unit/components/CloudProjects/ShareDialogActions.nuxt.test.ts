// Third party imports
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { flushPromises } from "@vue/test-utils";

// Local imports
import {
  COMPANY,
  PAUL,
  PAUL_LEVEL,
  button,
  chooseLevel,
  field,
  openShareDialog,
  press,
  sharedWith,
  shownLevel,
  shownNames,
  submitEmail,
  typeEmail,
} from "@vease_tests/utils/share_dialog_harness";
import {
  answerFailure,
  answerLater,
  click,
  feedback,
  find,
  isDisabled,
  pressEscape,
  savedVersion,
  sentRoutes,
  startCloudDialogs,
  text,
  unmountDialogs,
} from "@vease_tests/utils/cloud_dialogs_harness";
import { answerJson } from "@vease_tests/utils/cloud_projects_harness";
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

const BAD_REQUEST = 400;
const PUBLIC_DOMAIN = "example.com is a public email provider";
const LIMIT = "A project can be shared with at most 5 people or companies";
const MAKE_OWNER = `Make owner: ${PAUL.id}`;
const REMOVE = `Remove ${PAUL.id}`;

async function reopenShared(): Promise<void> {
  const store = useCloudProjectStore();
  store.setCurrent(savedVersion(2));
  store.shared = store.current;
  answerJson({ project: sharedWith(COMPANY) });
  store.dialog = "share";
  await flushPromises();
}

async function reopenAsNextAccount(): Promise<void> {
  const store = useCloudProjectStore();
  store.forgetAccount();
  await flushPromises();
  await reopenShared();
}

// Every action but the removal: owner, level, add, company
function areOthersDisabled(): boolean[] {
  return [
    button(MAKE_OWNER).disabled,
    field(PAUL_LEVEL).disabled,
    isDisabled("cloudShareAdd"),
    isDisabled("cloudShareCompany"),
  ];
}

describe("the actions of the share dialog", () => {
  beforeEach(() => {
    startCloudDialogs();
  });

  afterEach(() => {
    unmountDialogs();
    vi.unstubAllGlobals();
  });

  test("a refused person shows the message and stays in the field", async () => {
    await openShareDialog();
    await typeEmail(PAUL.id);
    answerFailure(BAD_REQUEST, LIMIT);
    await submitEmail();

    expect(text("cloudShareError")).toBe(LIMIT);
    expect(field("Add someone by email").value).toBe(PAUL.id);
    expect(feedback()).toStrictEqual([]);

    answerJson({ project: sharedWith(PAUL) });
    await submitEmail();

    expect(find("cloudShareError")).toBeUndefined();
  });

  test("a public domain shows the message", async () => {
    await openShareDialog();
    answerFailure(BAD_REQUEST, PUBLIC_DOMAIN);
    await click("cloudShareCompany");

    expect(text("cloudShareError")).toBe(PUBLIC_DOMAIN);
    expect(shownNames()).toStrictEqual([]);
  });

  test("a level that could not be changed goes back to the stored one", async () => {
    await openShareDialog(PAUL);
    answerFailure(BAD_REQUEST, "Failed to share the project");
    await chooseLevel(PAUL_LEVEL, "Editor");

    expect(sentRoutes()).toStrictEqual(["info", "share"]);
    expect(text("cloudShareError")).toBe("Failed to share the project");
    expect(shownLevel(PAUL_LEVEL)).toBe("Reader");
  });

  test("runs one action at a time, shown by its button", async () => {
    await openShareDialog(PAUL);
    await typeEmail("anna@client.example");
    const answerRemove = answerLater();
    await press(REMOVE);
    await submitEmail();

    expect(sentRoutes()).toStrictEqual(["info", "unshare"]);
    expect(button(REMOVE).classList).toContain("v-btn--loading");
    expect(areOthersDisabled()).toStrictEqual([true, true, true, true]);

    await answerRemove({ project: sharedWith(PAUL) });

    expect(button(REMOVE).classList).not.toContain("v-btn--loading");
    expect(areOthersDisabled()).toStrictEqual([false, false, false, false]);
  });

  test("cannot be closed while an action runs", async () => {
    await openShareDialog(PAUL);
    const answerRemove = answerLater();
    await press(REMOVE);
    await pressEscape();

    expect(useCloudProjectStore().dialog).toBe("share");
    expect(isDisabled("cloudDialogClose")).toBe(true);

    await answerRemove({ project: sharedWith() });

    expect(isDisabled("cloudDialogClose")).toBe(false);
  });

  test("does nothing while a save runs", async () => {
    await openShareDialog(PAUL);
    useCloudProjectStore().saving = true;
    await flushPromises();
    await press(REMOVE);

    expect(button(REMOVE).disabled).toBe(true);
    expect(sentRoutes()).toStrictEqual(["info"]);
  });

  test("an answer after an account change leaves the next dialog as is", async () => {
    await openShareDialog(PAUL);
    const answerRemove = answerLater();
    await press(REMOVE);
    await reopenAsNextAccount();

    expect(isDisabled("cloudDialogClose")).toBe(false);

    await answerRemove({ project: sharedWith() });

    expect(shownNames()).toStrictEqual(["Everyone at example.com"]);
    expect(useCloudProjectStore().current).toStrictEqual(savedVersion(2));
  });

  test("a failure after an account change shows in the feedback only", async () => {
    await openShareDialog(PAUL);
    const answerRemove = answerLater();
    await press(REMOVE);
    await reopenAsNextAccount();
    await answerRemove({ description: "Failed to share the project" }, BAD_REQUEST);

    expect(find("cloudShareError")).toBeUndefined();
    expect(feedback()).toStrictEqual([
      { type: "error", description: "Failed to share the project" },
    ]);
  });

  test("what was typed is gone the next time it opens", async () => {
    await openShareDialog();
    await typeEmail(PAUL.id);
    await pressEscape();
    await reopenShared();

    expect(field("Add someone by email").value).toBe("");
  });
});
