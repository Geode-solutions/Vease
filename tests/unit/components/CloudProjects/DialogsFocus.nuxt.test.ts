// Third party imports
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { promiseTimeout } from "@vueuse/core";

// Local imports
import {
  COMPANY,
  PAUL,
  button,
  field,
  openShareDialog,
  press,
  settleDialogs,
  sharedWith,
} from "@vease_tests/utils/share_dialog_harness";
import { MINE, openDialogWith } from "@vease_tests/utils/open_cloud_dialog_harness";
import {
  answerFailure,
  click,
  get,
  pressEscape,
  startCloudDialogs,
  unmountDialogs,
} from "@vease_tests/utils/cloud_dialogs_harness";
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

const BAD_REQUEST = 400;
// More than one
const FRAME_MS = 50;
const MAKE_OWNER = `Make owner: ${PAUL.id}`;
const DELETE = "Delete Model";

// What a click or Enter does: the control has the focus first
async function pressFocused(label: string): Promise<void> {
  button(label).focus();
  await press(label);
  await settleDialogs();
}

async function remove(name: string): Promise<void> {
  const control = button(`Remove ${name}`);
  control.focus();
  // Vuetify checks in the next frame that the first focus is still in the dialog
  await promiseTimeout(FRAME_MS);
  control.click();
  // As browsers do for a button that is disabled while its action runs
  control.blur();
  await settleDialogs();
}

// In a confirmation, whose focused button is gone once it closes
async function clickFocused(testId: string): Promise<void> {
  get(testId).focus();
  await click(testId);
  await settleDialogs();
}

describe("the focus after an action of the cloud dialogs", () => {
  beforeEach(() => {
    startCloudDialogs();
  });

  afterEach(() => {
    unmountDialogs();
    vi.unstubAllGlobals();
  });

  test("goes to the next entry after a removal", async () => {
    await openShareDialog(PAUL, COMPANY);
    answerJson({ project: sharedWith(COMPANY) });
    await remove(PAUL.id);

    expect(document.activeElement).toBe(field("Access of Everyone at example.com"));
  });

  test("goes to the email field once the last entry is removed", async () => {
    await openShareDialog(PAUL, COMPANY);
    answerJson({ project: sharedWith(PAUL) });
    await remove("Everyone at example.com");

    expect(document.activeElement).toBe(field("Add someone by email"));
  });

  test("goes back to the button of a removal that failed", async () => {
    await openShareDialog(PAUL);
    answerFailure(BAD_REQUEST, "Refused");
    await remove(PAUL.id);

    expect(document.activeElement).toBe(button(`Remove ${PAUL.id}`));
  });

  test("stays where the user put it during a removal", async () => {
    await openShareDialog(PAUL, COMPANY);
    answerJson({ project: sharedWith(COMPANY) });
    button(`Remove ${PAUL.id}`).click();
    get("cloudDialogClose").focus();
    await settleDialogs();

    expect(document.activeElement).toBe(get("cloudDialogClose"));
  });

  test.each([
    {
      name: "cancel",
      close: async (): Promise<void> => {
        await clickFocused("cloudConfirmCancel");
      },
    },
    { name: "escape", close: pressEscape },
  ])("$name in a confirmation gives it back to the button that asked", async ({ close }) => {
    await openShareDialog(PAUL);
    await pressFocused(MAKE_OWNER);
    get("cloudConfirmCancel").focus();
    await close();
    await settleDialogs();

    expect(document.activeElement).toBe(button(MAKE_OWNER));
  });

  test("goes back to the button of a refused transfer", async () => {
    await openShareDialog(PAUL);
    await pressFocused(MAKE_OWNER);
    answerFailure(BAD_REQUEST, "Refused");
    await clickFocused("cloudConfirmSubmit");

    expect(document.activeElement).toBe(button(MAKE_OWNER));
  });

  test("goes back to the project that is not deleted", async () => {
    await openDialogWith([MINE]);
    await pressFocused(DELETE);
    await clickFocused("cloudConfirmCancel");

    expect(document.activeElement).toBe(button(DELETE));
  });

  test("goes to the tab of the list once a project is deleted", async () => {
    await openDialogWith([MINE]);
    await pressFocused(DELETE);
    answerJson({});
    answerJson({ projects: [] });
    await clickFocused("cloudConfirmSubmit");

    expect(document.activeElement).toBe(get("cloudOpenTabOwner"));
  });
});
