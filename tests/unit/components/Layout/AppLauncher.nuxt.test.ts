// Third party imports
import { type Ref, computed, ref } from "vue";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { flushPromises } from "@vue/test-utils";
import { mockNuxtImport } from "@nuxt/test-utils/runtime";

// Local imports
import {
  LAUNCHER_STUB,
  NUXT_PAGE_STUB,
  mockAppLauncherDependencies,
  mockLauncherAuth,
} from "@vease_tests/utils/app_shell_harness";
import { mountWithPlugins, setupActivePinia } from "@vease_tests/utils";
import AppLauncher from "@vease/components/Layout/AppLauncher.vue";
import { Status } from "@ogw_front/utils/status";
import type { getInfraStore } from "@vease/utils/external_stores";
import { parseNull } from "@vease_tests/utils/null_value";
import type { useAuth } from "@vease/composables/auth";
import type { useColorTheme } from "@vease/composables/color_theme";
import type { useExtensions } from "@vease/composables/extensions";
import { useUsage } from "@vease/composables/usage";

vi.setConfig({ testTimeout: 10_000 });

// The build-time login switch, on as in every shipped build unless a test turns it off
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
vi.mock(import("@vease/composables/usage"), () => ({
  useUsage: vi.fn<typeof useUsage>(),
}));

const stubs = { NuxtPage: NUXT_PAGE_STUB, Launcher: LAUNCHER_STUB, AuthWrapper: true };

// A signed in user whose email verification the test drives
function mockSignedInUser(isVerified: Ref<boolean>): void {
  mockLauncherAuth({
    isUserAuthenticated: computed(() => isVerified.value),
    isAutoLoginPending: ref(false),
    user: ref({ getIdToken: vi.fn<() => Promise<string>>().mockResolvedValue("id-token") }),
  });
}

describe("app launcher", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setupActivePinia();
    appConfig.vease.requireLogin = true;
  });

  test("shows the launcher inside NuxtPage until the infra is created", () => {
    mockAppLauncherDependencies(Status.NOT_CREATED);
    const wrapper = mountWithPlugins(AppLauncher, { global: { stubs } });

    expect(wrapper.find("[data-testid='launcherScroll']").exists()).toBe(true);
    expect(wrapper.find("[data-testid='launcherStub']").exists()).toBe(true);
    expect(wrapper.find("[data-testid='pageStub']").exists()).toBe(false);
  });

  test("shows the page to a signed in user once the infra is created", () => {
    mockAppLauncherDependencies(Status.CREATED);
    mockSignedInUser(ref(true));
    const wrapper = mountWithPlugins(AppLauncher, { global: { stubs } });
    const page = wrapper.find("[data-testid='pageStub']");

    expect(page.exists()).toBe(true);
    expect(page.classes()).toContain("fill-height");
    expect(wrapper.find("[data-testid='launcherScroll']").exists()).toBe(false);
  });

  test("keeps the launcher for a user not signed in, even once the infra is created", () => {
    mockAppLauncherDependencies(Status.CREATED);
    const wrapper = mountWithPlugins(AppLauncher, { global: { stubs } });

    expect(wrapper.find("[data-testid='launcherStub']").exists()).toBe(true);
    expect(wrapper.find("[data-testid='pageStub']").exists()).toBe(false);
  });

  test("shows the page with no user once the infra is created when login is off", () => {
    appConfig.vease.requireLogin = false;
    mockAppLauncherDependencies(Status.CREATED);
    const wrapper = mountWithPlugins(AppLauncher, { global: { stubs } });

    expect(wrapper.find("[data-testid='pageStub']").exists()).toBe(true);
    expect(wrapper.find("[data-testid='launcherScroll']").exists()).toBe(false);
  });

  test("shows the page on login and the launcher again on logout", async () => {
    mockAppLauncherDependencies(Status.CREATED);
    // As vuefire's current user: null when nobody is signed in, a verified user once logged in
    const user = ref<{ emailVerified: boolean; getIdToken: () => Promise<string> } | null>(
      parseNull(),
    );
    mockLauncherAuth({
      isUserAuthenticated: computed(() => user.value?.emailVerified === true),
      isAutoLoginPending: ref(false),
      user,
    });
    const wrapper = mountWithPlugins(AppLauncher, { global: { stubs } });
    await flushPromises();

    expect(wrapper.find("[data-testid='pageStub']").exists()).toBe(false);

    user.value = {
      emailVerified: true,
      getIdToken: vi.fn<() => Promise<string>>().mockResolvedValue("id-token"),
    };
    await flushPromises();

    expect(wrapper.find("[data-testid='pageStub']").exists()).toBe(true);

    user.value = parseNull();
    await flushPromises();

    expect(wrapper.find("[data-testid='pageStub']").exists()).toBe(false);
    expect(wrapper.find("[data-testid='launcherStub']").exists()).toBe(true);
  });

  test("requires the login before launching and waits for the auto login", () => {
    mockAppLauncherDependencies(Status.NOT_CREATED, true);
    const wrapper = mountWithPlugins(AppLauncher, { global: { stubs } });
    const launcher = wrapper.findComponent(LAUNCHER_STUB);

    expect(launcher.props()).toMatchObject({
      requireAuth: true,
      isAuthPending: true,
      isUserAuthenticated: false,
    });
  });

  test("launches without login when login is off", () => {
    appConfig.vease.requireLogin = false;
    mockAppLauncherDependencies(Status.NOT_CREATED);
    const wrapper = mountWithPlugins(AppLauncher, { global: { stubs } });

    expect(wrapper.findComponent(LAUNCHER_STUB).props("requireAuth")).toBe(false);
  });

  test("reports the usage session of the launch", () => {
    mockAppLauncherDependencies(Status.NOT_CREATED);
    mountWithPlugins(AppLauncher, { global: { stubs } });

    // oxlint-disable-next-line vitest/prefer-called-times -- shared config also enables the contradictory prefer-called-once
    expect(useUsage).toHaveBeenCalledOnce();
  });

  test("gives no auth token to the launcher for a user whose email is not verified", async () => {
    mockAppLauncherDependencies(Status.NOT_CREATED);
    const getIdToken = vi.fn<() => Promise<string>>().mockResolvedValue("id-token");
    const auth = {
      isUserAuthenticated: computed(() => false),
      isAutoLoginPending: ref(false),
      user: ref({ emailVerified: false, getIdToken }),
    };
    mockLauncherAuth(auth);
    const wrapper = mountWithPlugins(AppLauncher, { global: { stubs } });
    await flushPromises();

    expect(getIdToken).not.toHaveBeenCalled();
    expect(wrapper.findComponent(LAUNCHER_STUB).props()).toMatchObject({
      isUserAuthenticated: false,
      authToken: undefined,
    });
  });

  test("gives the auth token once the signed in user gets verified", async () => {
    mockAppLauncherDependencies(Status.NOT_CREATED);
    const getIdToken = vi.fn<() => Promise<string>>().mockResolvedValue("id-token");
    const isVerified = ref(false);
    const auth = {
      isUserAuthenticated: computed(() => isVerified.value),
      isAutoLoginPending: ref(false),
      user: ref({ getIdToken }),
    };
    mockLauncherAuth(auth);
    const wrapper = mountWithPlugins(AppLauncher, { global: { stubs } });
    await flushPromises();

    isVerified.value = true;
    await flushPromises();

    expect(wrapper.findComponent(LAUNCHER_STUB).props("authToken")).toBe("id-token");
  });
});
