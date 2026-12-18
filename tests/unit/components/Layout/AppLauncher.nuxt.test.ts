// Third party imports
import { beforeEach, describe, expect, test, vi } from "vitest";
import { computed, ref } from "vue";
import { flushPromises } from "@vue/test-utils";
import { mockNuxtImport } from "@nuxt/test-utils/runtime";

// Local imports
import {
  LAUNCHER_STUB,
  NUXT_PAGE_STUB,
  mockAppLauncherDependencies,
  mockLauncherAuth,
  mockLauncherTerms,
} from "@vease_tests/utils/app_shell_harness";
import { mountWithPlugins, setupActivePinia } from "@vease_tests/utils";
import AppLauncher from "@vease/components/Layout/AppLauncher.vue";
import { Status } from "@ogw_front/utils/status";
import type { getInfraStore } from "@vease/utils/external_stores";
import { runFunctionWhenMicroservicesConnected } from "@ogw_front/composables/run_function_when_microservices_connected";
import type { useAuth } from "@vease/composables/auth";
import type { useColorTheme } from "@vease/composables/color_theme";
import type { useExtensions } from "@vease/composables/extensions";
import type { useTerms } from "@vease/composables/terms";
import { useUsage } from "@vease/composables/usage";

vi.setConfig({ testTimeout: 10_000 });

// The build-time login switch, on as in every shipped build unless a test turns it off
const { appConfig } = vi.hoisted(() => ({ appConfig: { vease: { requireLogin: true } } }));
mockNuxtImport("useAppConfig", () => (): typeof appConfig => appConfig);

vi.mock(import("@ogw_front/composables/run_function_when_microservices_connected"), () => ({
  runFunctionWhenMicroservicesConnected: vi.fn<typeof runFunctionWhenMicroservicesConnected>(),
}));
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
vi.mock(import("@vease/composables/terms"), () => ({
  useTerms: vi.fn<typeof useTerms>(),
}));
vi.mock(import("@vease/composables/usage"), () => ({
  useUsage: vi.fn<typeof useUsage>(),
}));

const stubs = { NuxtPage: NUXT_PAGE_STUB, Launcher: LAUNCHER_STUB, AuthWrapper: true };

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

  test("shows the page once the infra is created", () => {
    mockAppLauncherDependencies(Status.CREATED);
    const wrapper = mountWithPlugins(AppLauncher, { global: { stubs } });
    const page = wrapper.find("[data-testid='pageStub']");

    expect(page.exists()).toBe(true);
    expect(page.classes()).toContain("fill-height");
    expect(wrapper.find("[data-testid='launcherScroll']").exists()).toBe(false);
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

  test("checks the terms once the signed in user gets verified", async () => {
    mockAppLauncherDependencies(Status.NOT_CREATED);
    const terms = mockLauncherTerms("checking");
    const isVerified = ref(false);
    mockLauncherAuth({
      isUserAuthenticated: computed(() => isVerified.value),
      isAutoLoginPending: ref(false),
      user: ref({ getIdToken: vi.fn<() => Promise<string>>().mockResolvedValue("id-token") }),
    });
    mountWithPlugins(AppLauncher, { global: { stubs } });
    await flushPromises();

    // oxlint-disable-next-line vitest/prefer-called-times -- shared config also enables the contradictory prefer-called-once
    expect(terms.resetTerms).toHaveBeenCalledOnce();
    expect(terms.checkTerms).not.toHaveBeenCalled();

    isVerified.value = true;
    await flushPromises();

    // oxlint-disable-next-line vitest/prefer-called-times -- shared config also enables the contradictory prefer-called-once
    expect(terms.checkTerms).toHaveBeenCalledOnce();
  });

  test("recovers from an expired token without network once the terms are checked again", async () => {
    mockAppLauncherDependencies(Status.NOT_CREATED);
    const terms = mockLauncherTerms("checking");
    const getIdToken = vi
      .fn<() => Promise<string>>()
      .mockRejectedValue(new Error("auth/network-request-failed"));
    mockLauncherAuth({
      isUserAuthenticated: computed(() => true),
      isAutoLoginPending: ref(false),
      user: ref({ getIdToken }),
    });
    const wrapper = mountWithPlugins(AppLauncher, { global: { stubs } });
    await flushPromises();

    // oxlint-disable-next-line vitest/prefer-called-times -- shared config also enables the contradictory prefer-called-once
    expect(terms.checkTerms).toHaveBeenCalledOnce();

    getIdToken.mockResolvedValue("id-token");
    terms.termsStatus.value = "accepted";
    await flushPromises();

    expect(wrapper.findComponent(LAUNCHER_STUB).props("authToken")).toBe("id-token");
  });

  test("gives the auth token only once the terms are accepted", async () => {
    mockAppLauncherDependencies(Status.NOT_CREATED);
    const terms = mockLauncherTerms("required");
    mockLauncherAuth({
      isUserAuthenticated: computed(() => true),
      isAutoLoginPending: ref(false),
      user: ref({ getIdToken: vi.fn<() => Promise<string>>().mockResolvedValue("id-token") }),
    });
    const wrapper = mountWithPlugins(AppLauncher, { global: { stubs } });
    await flushPromises();

    expect(wrapper.findComponent(LAUNCHER_STUB).props()).toMatchObject({
      isUserAuthenticated: false,
      authToken: undefined,
    });

    terms.termsStatus.value = "accepted";
    await flushPromises();

    expect(wrapper.findComponent(LAUNCHER_STUB).props()).toMatchObject({
      isUserAuthenticated: true,
      authToken: "id-token",
    });
  });

  test("updates the extensions only once the terms are accepted", async () => {
    mockAppLauncherDependencies(Status.NOT_CREATED);
    const terms = mockLauncherTerms("required");
    mockLauncherAuth({
      isUserAuthenticated: computed(() => true),
      isAutoLoginPending: ref(false),
      user: ref({ getIdToken: vi.fn<() => Promise<string>>().mockResolvedValue("id-token") }),
    });
    mountWithPlugins(AppLauncher, { global: { stubs } });
    await flushPromises();

    expect(runFunctionWhenMicroservicesConnected).not.toHaveBeenCalled();

    terms.termsStatus.value = "accepted";
    await flushPromises();

    // oxlint-disable-next-line vitest/prefer-called-times -- shared config also enables the contradictory prefer-called-once
    expect(runFunctionWhenMicroservicesConnected).toHaveBeenCalledOnce();
  });
});
