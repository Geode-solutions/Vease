// Third party imports
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { flushPromises } from "@vue/test-utils";
import { useBackStore } from "@ogw_front/stores/back";
import { useFeedbackStore } from "@ogw_front/stores/feedback";

// Local imports
import {
  LINK,
  LINKED_FILE,
  address,
  answerDownload,
  startProjectLink,
  visit,
} from "@vease_tests/utils/project_link_harness";
import {
  PROJECT,
  PROJECT_ID,
  SIGNED_UPLOAD_URL,
  answerFile,
} from "@vease_tests/utils/cloud_projects_harness";
import {
  answerFailure,
  answerLater,
  feedback,
  savedVersion,
  sentRoutes,
} from "@vease_tests/utils/cloud_dialogs_harness";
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

const NOT_FOUND = 404;
const FORBIDDEN = 403;
const SERVER_ERROR = 500;
const NOT_AVAILABLE = "This project does not exist or is not shared with you.";
const TERMS = "Please accept the terms of use";

describe("the outcome of a project link", () => {
  let openProject = mockOpenProject();

  beforeEach(() => {
    openProject = mockOpenProject();
    openProject.mockResolvedValue(true);
  });

  afterEach(() => {
    visit("/");
    vi.unstubAllGlobals();
  });

  test.each(["short", "", `${PROJECT_ID}0`, "abcdefghij012345678é", "abcdefghij/123456789"])(
    "refuses the id %j without a request",
    async (id) => {
      startProjectLink(`/?project=${encodeURIComponent(id)}`, true);
      await useProjectLink().openLinkedProject();

      expect(sentRoutes()).toStrictEqual([]);
      expect(address()).toBe("/");
      expect(feedback()).toStrictEqual([{ type: "error", description: NOT_AVAILABLE }]);
    },
  );

  test.each([
    { status: NOT_FOUND, description: "Project not found", shown: NOT_AVAILABLE },
    { status: FORBIDDEN, description: TERMS, shown: TERMS },
  ])(
    "a $status shows one message and leaves the open project",
    async ({ status, description, shown }) => {
      startProjectLink(LINK, true);
      const store = useCloudProjectStore();
      store.setCurrent(savedVersion(2));
      answerFailure(status, description);
      await useProjectLink().openLinkedProject();

      expect(feedback()).toStrictEqual([{ type: "error", description: shown }]);
      expect(openProject).not.toHaveBeenCalled();
      expect(store.current).toStrictEqual(savedVersion(2));
    },
  );

  test("shows the app busy during the download only", async () => {
    startProjectLink(LINK, true);
    const opening = Promise.withResolvers<boolean>();
    openProject.mockReturnValue(opening.promise);
    const answerUrl = answerLater();
    const linked = useProjectLink().openLinkedProject();
    await flushPromises();

    expect(useBackStore().is_busy).toBe(true);

    answerFile("content");
    await answerUrl({ url: SIGNED_UPLOAD_URL, project: PROJECT });

    // The save question can be open now
    expect(openProject).toHaveBeenCalledExactlyOnceWith(LINKED_FILE, PROJECT);
    expect(useBackStore().is_busy).toBe(false);

    opening.resolve(true);
    await linked;
  });

  test("a failed download no longer shows the app busy", async () => {
    startProjectLink(LINK, true);
    answerFailure(SERVER_ERROR, "Failed to download the project");
    await useProjectLink().openLinkedProject();

    expect(useBackStore().is_busy).toBe(false);
  });

  test.each([
    { outcome: "succeeding", status: undefined },
    { outcome: "failing", status: SERVER_ERROR },
  ])("an account change stops a download $outcome silently", async ({ status }) => {
    startProjectLink(LINK, true);
    const answerUrl = answerLater();
    const linked = useProjectLink().openLinkedProject();
    await flushPromises();
    useCloudProjectStore().forgetAccount();
    answerFile("content");
    await answerUrl({ url: SIGNED_UPLOAD_URL, project: PROJECT }, status);
    await linked;

    expect(openProject).not.toHaveBeenCalled();
    expect(feedback()).toStrictEqual([]);
  });

  test("a rejected load shows one message", async () => {
    startProjectLink(LINK, true);
    openProject.mockRejectedValue(new Error("[POST] /import_project: 500"));
    answerDownload();
    await useProjectLink().openLinkedProject();

    expect(feedback()).toStrictEqual([
      { type: "error", description: "The project could not be opened" },
    ]);
  });

  test("a rejected load already reported adds no message", async () => {
    startProjectLink(LINK, true);
    openProject.mockImplementation(async () => {
      await Promise.resolve();
      useFeedbackStore().add_error(SERVER_ERROR, "/import_project", "Error", "Import failed");
      throw new Error("Import failed");
    });
    answerDownload();
    await useProjectLink().openLinkedProject();

    expect(feedback()).toStrictEqual([{ type: "error", description: "Import failed" }]);
  });
});
