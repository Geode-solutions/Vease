// Third party imports
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { mockNuxtImport } from "@nuxt/test-utils/runtime";

// Local imports
import {
  LINK,
  LINKED_FILE,
  address,
  answerDownload,
  visit,
} from "@vease_tests/utils/project_link_harness";
import { feedback, sentRoutes } from "@vease_tests/utils/cloud_dialogs_harness";
import { PROJECT } from "@vease_tests/utils/cloud_projects_harness";
import type { getInfraStore } from "@vease/utils/external_stores";
import { launchLink } from "@vease_tests/utils/launcher_link_harness";
import { mockOpenProject } from "@vease_tests/utils/open_project_harness";
import type { useAuth } from "@vease/composables/auth";
import type { useColorTheme } from "@vease/composables/color_theme";
import type { useExtensions } from "@vease/composables/extensions";
import type { useOpenProject } from "@vease/composables/open_project";

vi.setConfig({ testTimeout: 10_000 });

const { appConfig } = vi.hoisted(() => ({ appConfig: { vease: { requireLogin: true } } }));
mockNuxtImport("useAppConfig", () => (): typeof appConfig => appConfig);

vi.mock(import("@vease/utils/external_stores"), () => ({
  getInfraStore: vi.fn<typeof getInfraStore>(),
}));
vi.mock(import("@vease/composables/auth"), () => ({
  useAuth: vi.fn<typeof useAuth>(),
}));
vi.mock(import("@vease/composables/color_theme"), () => ({
  useColorTheme: vi.fn<typeof useColorTheme>(),
}));
vi.mock(import("@vease/composables/extensions"), () => ({
  useExtensions: vi.fn<typeof useExtensions>(),
}));
vi.mock(import("@vease/composables/open_project"), () => ({
  useOpenProject: vi.fn<typeof useOpenProject>(),
}));

const SIGN_IN = {
  type: "warning",
  description: "Sign in to open the project of your link",
};

describe("a project link in the app launcher", () => {
  let openProject = mockOpenProject();

  beforeEach(() => {
    openProject = mockOpenProject();
    openProject.mockResolvedValue(true);
  });

  afterEach(() => {
    visit("/");
    vi.unstubAllGlobals();
  });

  test("opens once the user is signed in and the microservices are connected", async () => {
    appConfig.vease.requireLogin = true;
    const { signIn, signOut, endAutoLogin, connect } = await launchLink();
    await endAutoLogin();
    // A sign in refused for its email, then a good one
    await signIn(false);
    await signOut();
    await signIn();

    expect(address()).toBe(LINK);
    expect(sentRoutes()).toStrictEqual([]);

    answerDownload();
    await connect();

    expect(address()).toBe("/");
    expect(openProject).toHaveBeenCalledExactlyOnceWith(LINKED_FILE, PROJECT);
    expect(feedback()).toStrictEqual([]);
  });

  test("without a required login, asks to sign in then opens it", async () => {
    appConfig.vease.requireLogin = false;
    const { signIn, endAutoLogin, connect } = await launchLink();
    await connect();

    // The saved session can still sign the user in
    expect(feedback()).toStrictEqual([]);

    await endAutoLogin();

    expect(feedback()).toStrictEqual([SIGN_IN]);
    expect(address()).toBe(LINK);

    answerDownload();
    await signIn();

    expect(openProject).toHaveBeenCalledExactlyOnceWith(LINKED_FILE, PROJECT);
    expect(feedback()).toStrictEqual([SIGN_IN]);
  });

  test("the login form alone asks to sign in when the login is required", async () => {
    appConfig.vease.requireLogin = true;
    const { endAutoLogin, connect } = await launchLink();
    await endAutoLogin();
    await connect();

    expect(feedback()).toStrictEqual([]);
    expect(address()).toBe(LINK);
  });
});
