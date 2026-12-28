// Third party imports
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { Status } from "@ogw_front/utils/status";
import { createWebHistory } from "vue-router";
import { useInfraStore } from "@ogw_front/stores/infra";

// Local imports
import {
  LINK,
  LINKED_FILE,
  address,
  answerDownload,
  startProjectLink,
  visit,
} from "@vease_tests/utils/project_link_harness";
import { PROJECT, PROJECT_ID } from "@vease_tests/utils/cloud_projects_harness";
import { feedback, lastBody, sentRoutes } from "@vease_tests/utils/cloud_dialogs_harness";
import { mockOpenProject } from "@vease_tests/utils/open_project_harness";
import type { useAuth } from "@vease/composables/auth";
import type { useOpenProject } from "@vease/composables/open_project";
import { useProjectLink } from "@vease/composables/project_link";

vi.setConfig({ testTimeout: 10_000 });

vi.mock(import("@vease/composables/auth"), () => ({
  useAuth: vi.fn<typeof useAuth>(),
}));

vi.mock(import("@vease/composables/open_project"), () => ({
  useOpenProject: vi.fn<typeof useOpenProject>(),
}));

describe("opening a project from its link", () => {
  let openProject = mockOpenProject();

  beforeEach(() => {
    openProject = mockOpenProject();
    openProject.mockResolvedValue(true);
  });

  afterEach(() => {
    visit("/");
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  test("asks nothing without a link", async () => {
    startProjectLink("/?other=1", true);
    await useProjectLink().openLinkedProject();

    expect(sentRoutes()).toStrictEqual([]);
    expect(address()).toBe("/?other=1");
    expect(feedback()).toStrictEqual([]);
  });

  test("opens the project of the link", async () => {
    startProjectLink(LINK, true);
    answerDownload();
    await useProjectLink().openLinkedProject();

    expect(lastBody()).toBeUndefined();
    expect(sentRoutes()).toStrictEqual(["download", "upload"]);
    expect(openProject).toHaveBeenCalledExactlyOnceWith(LINKED_FILE, PROJECT);
    expect(feedback()).toStrictEqual([]);
  });

  test("keeps the link until the user is signed in", async () => {
    const signedIn = startProjectLink(LINK, false);
    const { openLinkedProject } = useProjectLink();
    await openLinkedProject();

    expect(address()).toBe(LINK);
    expect(sentRoutes()).toStrictEqual([]);

    signedIn.value = true;
    answerDownload();
    await openLinkedProject();

    expect(address()).toBe("/");
    expect(openProject).toHaveBeenCalledExactlyOnceWith(LINKED_FILE, PROJECT);
  });

  test("keeps the link until the microservices are connected", async () => {
    startProjectLink(LINK, true);
    useInfraStore().register_microservice({
      $id: "back",
      status: Status.NOT_CONNECTED,
      connect: vi.fn<() => void>(),
    });
    await useProjectLink().openLinkedProject();

    expect(address()).toBe(LINK);
    expect(sentRoutes()).toStrictEqual([]);
  });

  // The account page has another address, without the link
  test("opens the project when the user went to another page to sign in", async () => {
    const signedIn = startProjectLink(LINK, false);
    const { openLinkedProject } = useProjectLink();
    visit("/account");
    signedIn.value = true;
    answerDownload();
    await openLinkedProject();

    expect(address()).toBe("/account");
    expect(openProject).toHaveBeenCalledExactlyOnceWith(LINKED_FILE, PROJECT);
  });

  test("two calls download once, the link being gone at once", async () => {
    startProjectLink(LINK, true);
    const { openLinkedProject } = useProjectLink();
    answerDownload();
    const first = openLinkedProject();

    expect(address()).toBe("/");

    await Promise.all([first, openLinkedProject()]);

    expect(sentRoutes()).toStrictEqual(["download", "upload"]);
    expect(openProject).toHaveBeenCalledExactlyOnceWith(LINKED_FILE, PROJECT);
  });

  test("going back to the address of the link does not open it again", async () => {
    startProjectLink(LINK, true);
    const { openLinkedProject } = useProjectLink();
    answerDownload();
    await openLinkedProject();
    visit(LINK);
    await openLinkedProject();

    expect(openProject).toHaveBeenCalledExactlyOnceWith(LINKED_FILE, PROJECT);
  });

  test("leaves the rest of the address and the history state", async () => {
    startProjectLink(`/?cloud_url=host.run.app&project=${PROJECT_ID}#cloud_token=secret`, true);
    answerDownload();
    await useProjectLink().openLinkedProject();

    expect(address()).toBe("/?cloud_url=host.run.app#cloud_token=secret");
    expect(history.state).toStrictEqual({ position: 3 });
  });

  // The router writes the address of its state again when it leaves the page
  test("takes the link out of the address the router goes back to", async () => {
    startProjectLink(`/?cloud_url=host.run.app&project=${PROJECT_ID}#part`, true);
    // No state yet, as when the app starts
    history.replaceState(undefined, "");
    const routerHistory = createWebHistory();
    answerDownload();
    await useProjectLink().openLinkedProject();

    expect(history.state).toMatchObject({
      current: "/?cloud_url=host.run.app#part",
      position: history.length - 1,
    });

    const replaceState = vi.spyOn(history, "replaceState");
    routerHistory.push("/account");

    expect(replaceState).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ current: "/?cloud_url=host.run.app#part", forward: "/account" }),
      "",
      expect.stringMatching(/\/\?cloud_url=host\.run\.app#part$/u),
    );
    expect(address()).toBe("/account");

    routerHistory.destroy();
  });
});
