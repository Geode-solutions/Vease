// Third party imports
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

// Local imports
import {
  PAUL,
  openShareDialog,
  press,
  settleDialogs,
  sharedWith,
  shownNames,
} from "@vease_tests/utils/share_dialog_harness";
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
const REFUSED = "This person needs a verified Vease account and access to the project";
const MAKE_OWNER = `Make owner: ${PAUL.id}`;
// The API only sends the list to the owner
const TRANSFERRED = {
  ...sharedWith(),
  ownerEmail: PAUL.id,
  level: "editor",
  via: "person",
  members: undefined,
};

describe("transferring a project from the share dialog", () => {
  beforeEach(() => {
    startCloudDialogs();
  });

  afterEach(() => {
    unmountDialogs();
    vi.unstubAllGlobals();
  });

  test("a confirmed transfer keeps the user as editor and closes", async () => {
    const store = useCloudProjectStore();
    await openShareDialog(PAUL);
    await press(MAKE_OWNER);

    expect(text("cloudConfirmMessage")).toBe(
      `${PAUL.id} will own “Model”. You can still open it and save to it, but no longer share or delete it.`,
    );

    answerJson({ project: TRANSFERRED });
    await click("cloudConfirmSubmit");

    expect(lastBody()).toStrictEqual({ projectId: PROJECT_ID, email: PAUL.id });
    expect(store.dialog).toBeUndefined();
    expect(store.current).toStrictEqual({
      ...savedVersion(2),
      ownerEmail: PAUL.id,
      level: "editor",
      via: "person",
      members: undefined,
    });
    expect(feedback()).toStrictEqual([
      { type: "success", description: "The project has a new owner" },
    ]);
  });

  test("a refused transfer shows the message", async () => {
    await openShareDialog(PAUL);
    await press(MAKE_OWNER);
    answerFailure(BAD_REQUEST, REFUSED);
    await click("cloudConfirmSubmit");

    expect(find("cloudConfirmMessage")).toBeUndefined();
    expect(text("cloudShareError")).toBe(REFUSED);
    expect(shownNames()).toStrictEqual([PAUL.id]);
    expect(useCloudProjectStore().current?.level).toBe("owner");
  });

  test("pressing Escape closes the confirmation only, without a transfer", async () => {
    await openShareDialog(PAUL);
    await press(MAKE_OWNER);
    await settleDialogs();
    await pressEscape();

    expect(find("cloudConfirmMessage")).toBeUndefined();
    expect(useCloudProjectStore().dialog).toBe("share");
    expect(sentRoutes()).toStrictEqual(["info"]);

    await settleDialogs();
    await pressEscape();

    expect(useCloudProjectStore().dialog).toBeUndefined();
  });

  test("a confirmation cannot be closed while its action runs", async () => {
    await openShareDialog(PAUL);
    await press(MAKE_OWNER);
    await settleDialogs();
    answerLater();
    await click("cloudConfirmSubmit");
    await pressEscape();

    expect(find("cloudConfirmMessage")).toBeDefined();
    expect(isDisabled("cloudConfirmCancel")).toBe(true);
    expect(isDisabled("cloudConfirmSubmit")).toBe(true);
  });
});
