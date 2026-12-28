// Third party imports
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { flushPromises } from "@vue/test-utils";

// Local imports
import {
  PAUL,
  button,
  openShareDialog,
  press,
  sharedWith,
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
  savedVersion,
  sentRoutes,
  startCloudDialogs,
  text,
  unmountDialogs,
} from "@vease_tests/utils/cloud_dialogs_harness";
import { answerJson, fetchMock } from "@vease_tests/utils/cloud_projects_harness";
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

const FORBIDDEN = 403;
const NOT_FOUND = 404;
const BAD_REQUEST = 400;
const SERVER_ERROR = 500;
const GATEWAY_TIMEOUT = 504;
const UNREACHABLE = "Could not reach the cloud projects service";
const ONLY_OWNER = "Only the owner can share this project";
const NEW_OWNER = "anna@client.example";
const LOST = "This project was deleted, or is no longer shared with you.";
const OUTDATED =
  "This list may be out of date. Close this dialog and open it again to see who has access.";
const REMOVE = `Remove ${PAUL.id}`;
const NOT_OWNED = {
  ...sharedWith(),
  ownerEmail: NEW_OWNER,
  level: "editor",
  via: "person",
  members: undefined,
};

// The connection is lost: nobody knows whether the API did it
function loseConnection(): void {
  fetchMock.mockRejectedValueOnce(new TypeError("Failed to fetch"));
}

describe("a failed action of the share dialog", () => {
  beforeEach(() => {
    startCloudDialogs();
  });

  afterEach(() => {
    unmountDialogs();
    vi.unstubAllGlobals();
  });

  test("shows the list the API has once the connection was lost", async () => {
    await openShareDialog();
    await typeEmail(PAUL.id);
    loseConnection();
    answerJson({ project: sharedWith(PAUL) });
    await submitEmail();

    expect(sentRoutes()).toStrictEqual(["info", "share", "info"]);
    expect(shownNames()).toStrictEqual([PAUL.id]);
    expect(text("cloudShareError")).toBe(UNREACHABLE);
    expect(find("cloudShareOutdated")).toBeUndefined();
    // The version stays the one of the open data
    expect(useCloudProjectStore().current).toStrictEqual({ ...savedVersion(2), members: [PAUL] });
  });

  test("keeps the actions disabled until the list is read again", async () => {
    await openShareDialog(PAUL);
    loseConnection();
    const answerInfo = answerLater();
    await press(REMOVE);

    expect(text("cloudShareError")).toBe(UNREACHABLE);
    expect(button(REMOVE).disabled).toBe(true);
    expect(isDisabled("cloudDialogClose")).toBe(true);

    await answerInfo({ project: sharedWith() });

    expect(shownNames()).toStrictEqual([]);
    expect(isDisabled("cloudDialogClose")).toBe(false);
  });

  test("refuses further changes once the project was transferred from elsewhere", async () => {
    await openShareDialog(PAUL);
    answerFailure(FORBIDDEN, ONLY_OWNER);
    answerJson({ project: NOT_OWNED });
    await press(REMOVE);

    expect(text("cloudShareError")).toBe(ONLY_OWNER);
    expect(text("cloudShareRefused")).toContain(`This project now belongs to ${NEW_OWNER}.`);
    expect(find("cloudShareForm")).toBeUndefined();
    expect(useCloudProjectStore().current).toMatchObject({
      level: "editor",
      ownerEmail: NEW_OWNER,
      version: 2,
    });
  });

  test("refuses further changes once the project was deleted from elsewhere", async () => {
    await openShareDialog(PAUL);
    answerFailure(NOT_FOUND, "Project not found");
    answerFailure(NOT_FOUND, "Project not found");
    await press(REMOVE);

    expect(text("cloudShareError")).toBe("Project not found");
    expect(text("cloudShareRefused")).toBe(LOST);
    expect(find("cloudShareForm")).toBeUndefined();
    expect(find("cloudShareClose")).toBeDefined();
  });

  test("says that the list may be out of date when it cannot be read again", async () => {
    await openShareDialog(PAUL);
    loseConnection();
    loseConnection();
    await press(REMOVE);

    expect(text("cloudShareError")).toBe(UNREACHABLE);
    expect(text("cloudShareOutdated")).toBe(OUTDATED);
    expect(shownNames()).toStrictEqual([PAUL.id]);

    answerJson({ project: sharedWith() });
    await press(REMOVE);

    expect(find("cloudShareOutdated")).toBeUndefined();
    expect(find("cloudShareError")).toBeUndefined();
  });

  test("a doubt about the list is gone the next time it opens", async () => {
    const store = useCloudProjectStore();
    await openShareDialog(PAUL);
    loseConnection();
    loseConnection();
    await press(REMOVE);
    await click("cloudDialogClose");
    answerJson({ project: sharedWith(PAUL) });
    store.dialog = "share";
    await flushPromises();

    expect(shownNames()).toStrictEqual([PAUL.id]);
    expect(find("cloudShareOutdated")).toBeUndefined();
  });

  // The API can have applied the change before the failure
  test.each([SERVER_ERROR, GATEWAY_TIMEOUT])("a %s reads the list again", async (status) => {
    await openShareDialog(PAUL);
    answerFailure(status, "Failed to share the project");
    answerJson({ project: sharedWith() });
    await press(REMOVE);

    expect(sentRoutes()).toStrictEqual(["info", "unshare", "info"]);
    expect(text("cloudShareError")).toBe("Failed to share the project");
    expect(shownNames()).toStrictEqual([]);
  });

  test("reads nothing again after a failure whose outcome is known", async () => {
    await openShareDialog(PAUL);
    answerFailure(BAD_REQUEST, "Failed to share the project");
    await press(REMOVE);

    expect(sentRoutes()).toStrictEqual(["info", "unshare"]);
  });

  test("an account change while the list is read again changes nothing", async () => {
    const store = useCloudProjectStore();
    await openShareDialog(PAUL);
    loseConnection();
    const answerInfo = answerLater();
    await press(REMOVE);
    store.forgetAccount();
    await flushPromises();
    store.setCurrent(savedVersion(2));
    await answerInfo({ project: NOT_OWNED });

    expect(store.current).toStrictEqual(savedVersion(2));
    expect(feedback()).toStrictEqual([]);
  });

  test("a change done after an account change is confirmed, naming nobody", async () => {
    await openShareDialog(PAUL);
    const answerRemove = answerLater();
    await press(REMOVE);
    useCloudProjectStore().forgetAccount();
    await flushPromises();
    await answerRemove({ project: sharedWith() });

    expect(feedback()).toStrictEqual([
      { type: "success", description: "The change made before the account changed was saved" },
    ]);
  });
});
