// Third party imports
import { beforeEach, describe, expect, test, vi } from "vitest";

// Local imports
import {
  LAUNCHER_STUB,
  NUXT_PAGE_STUB,
  mockAppLauncherDependencies,
} from "@vease_tests/utils/app_shell_harness";
import { mountWithPlugins, setupActivePinia } from "@vease_tests/utils";
import AppLauncher from "@vease/components/Layout/AppLauncher.vue";
import { Status } from "@ogw_front/utils/status";
import type { getInfraStore } from "@vease/utils/external_stores";
import type { useAuth } from "@vease/composables/auth";
import type { useColorTheme } from "@vease/composables/color_theme";
import type { useExtensions } from "@vease/composables/extensions";

vi.setConfig({ testTimeout: 10_000 });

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

const stubs = { NuxtPage: NUXT_PAGE_STUB, Launcher: LAUNCHER_STUB, AuthWrapper: true };

describe("app launcher", () => {
  beforeEach(() => {
    setupActivePinia();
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
});
