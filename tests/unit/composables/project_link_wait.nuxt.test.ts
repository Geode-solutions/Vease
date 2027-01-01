// Third party imports
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

// Local imports
import {
  LINK,
  LINKED_FILE,
  answerDownload,
  startProjectLink,
  visit,
} from "@vease_tests/utils/project_link_harness";
import { feedback, savedVersion } from "@vease_tests/utils/cloud_dialogs_harness";
import { PROJECT } from "@vease_tests/utils/cloud_projects_harness";
import { mockOpenProject } from "@vease_tests/utils/open_project_harness";
import type { useAuth } from "@vease/composables/auth";
import { useCloudProjectStore } from "@vease/stores/cloud_project";
import type { useOpenProject } from "@vease/composables/open_project";
import { useProjectLink } from "@vease/composables/project_link";

vi.setConfig({ testTimeout: 10_000 });

vi.mock(import("@vease/composables/auth"), () => ({
  useAuth: vi.fn<typeof useAuth>(),
}));

vi.mock(import("@vease/composables/open_project"), () => ({
  useOpenProject: vi.fn<typeof useOpenProject>(),
}));

const SIGN_IN = "Sign in to open the project of your link";

describe("a project link opened while the user does something else", () => {
  let openProject = mockOpenProject();

  beforeEach(() => {
    vi.useFakeTimers();
    openProject = mockOpenProject();
    openProject.mockResolvedValue(true);
    startProjectLink(LINK, true);
  });

  afterEach(() => {
    vi.useRealTimers();
    visit("/");
    vi.unstubAllGlobals();
  });

  test("waits until the cloud dialog is closed", async () => {
    const store = useCloudProjectStore();
    store.dialog = "share";
    answerDownload();
    void useProjectLink().openLinkedProject();
    await vi.runAllTimersAsync();

    expect(openProject).not.toHaveBeenCalled();

    store.dialog = undefined;
    await vi.runAllTimersAsync();

    expect(openProject).toHaveBeenCalledExactlyOnceWith(LINKED_FILE, PROJECT);
  });

  test("waits until the save ends, and until its conflict is answered", async () => {
    const store = useCloudProjectStore();
    store.setCurrent(savedVersion(2));
    store.saving = true;
    answerDownload();
    void useProjectLink().openLinkedProject();
    await vi.runAllTimersAsync();

    expect(openProject).not.toHaveBeenCalled();

    // The save fails, then tells it in a dialog a moment later
    store.saving = false;
    await Promise.resolve();
    store.dialog = "conflict";
    await vi.runAllTimersAsync();

    expect(openProject).not.toHaveBeenCalled();
    expect(store.current).toStrictEqual(savedVersion(2));

    store.dialog = undefined;
    await vi.runAllTimersAsync();

    expect(openProject).toHaveBeenCalledExactlyOnceWith(LINKED_FILE, PROJECT);
  });

  test("gives up silently when the account changes meanwhile", async () => {
    const store = useCloudProjectStore();
    store.dialog = "share";
    answerDownload();
    void useProjectLink().openLinkedProject();
    await vi.runAllTimersAsync();
    store.forgetAccount();
    await vi.runAllTimersAsync();

    expect(openProject).not.toHaveBeenCalled();
    expect(feedback()).toStrictEqual([]);
  });
});

describe("asking to sign in for a project link", () => {
  afterEach(() => {
    visit("/");
    vi.unstubAllGlobals();
  });

  test("asks once", () => {
    startProjectLink(LINK, false);
    const { askToSignIn } = useProjectLink();
    askToSignIn();
    askToSignIn();

    expect(feedback()).toStrictEqual([{ type: "warning", description: SIGN_IN }]);
  });

  test.each([
    { why: "there is no link", linkAddress: "/", isSignedIn: false },
    { why: "the user is signed in", linkAddress: LINK, isSignedIn: true },
  ])("asks nothing when $why", ({ linkAddress, isSignedIn }) => {
    startProjectLink(linkAddress, isSignedIn);
    useProjectLink().askToSignIn();

    expect(feedback()).toStrictEqual([]);
  });
});
