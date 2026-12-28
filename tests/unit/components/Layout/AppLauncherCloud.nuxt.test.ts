// Third party imports
import { type Ref, computed, nextTick, ref, shallowRef } from "vue";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { flushPromises } from "@vue/test-utils";
import { mockNuxtImport } from "@nuxt/test-utils/runtime";

// Local imports
import {
  LAUNCHER_STUB,
  type LauncherUser,
  NUXT_PAGE_STUB,
  launcherUser,
  mockAppLauncherDependencies,
  mockLauncherAuth,
} from "@vease_tests/utils/app_shell_harness";
import { cloudProject, pendingLoad } from "@vease_tests/utils/cloud_project_fixtures";
import { mountWithPlugins, setupActivePinia } from "@vease_tests/utils";
import AppLauncher from "@vease/components/Layout/AppLauncher.vue";
import { Status } from "@ogw_front/utils/status";
import type { getInfraStore } from "@vease/utils/external_stores";
import { parseNull } from "@vease_tests/utils/null_value";
import type { useAuth } from "@vease/composables/auth";
import { useCloudProjectStore } from "@vease/stores/cloud_project";
import type { useColorTheme } from "@vease/composables/color_theme";
import type { useExtensions } from "@vease/composables/extensions";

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

const stubs = { NuxtPage: NUXT_PAGE_STUB, Launcher: LAUNCHER_STUB, AuthWrapper: true };

function accountUser(uid: string, emailVerified = true): LauncherUser {
  return { ...launcherUser(), uid, emailVerified };
}

// Launches signed in, then opens a cloud project and a cloud dialog
async function launchWithCloudProject(): Promise<Ref<LauncherUser | null>> {
  const user = shallowRef<LauncherUser | null>(accountUser("first"));
  mockLauncherAuth({
    isUserAuthenticated: computed(() => user.value?.emailVerified === true),
    isAutoLoginPending: ref(false),
    user,
  });
  mountWithPlugins(AppLauncher, { global: { stubs } });
  await flushPromises();
  const store = useCloudProjectStore();
  store.setCurrent(cloudProject("opened"));
  store.dialog = "share";
  return user;
}

describe("the cloud project in the app launcher", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setupActivePinia();
    mockAppLauncherDependencies(Status.NOT_CREATED);
  });

  test("signing out unlinks the cloud project and closes its dialog", async () => {
    const user = await launchWithCloudProject();
    user.value = parseNull();
    await nextTick();

    expect(useCloudProjectStore().current).toBeUndefined();
    expect(useCloudProjectStore().dialog).toBeUndefined();
  });

  test.each([true, false])(
    "another account signing in (verified: %s) unlinks it at once",
    async (isVerified) => {
      const user = await launchWithCloudProject();
      const other = accountUser("second", isVerified);
      // Never answers: the unlinking must not wait for the token
      other.getIdTokenResult.mockReturnValue(Promise.withResolvers<never>().promise);
      user.value = other;
      await nextTick();

      expect(useCloudProjectStore().current).toBeUndefined();
      expect(useCloudProjectStore().dialog).toBeUndefined();
    },
  );

  test("a token refresh of the same user keeps it", async () => {
    const user = await launchWithCloudProject();
    user.value = accountUser("first");
    await flushPromises();

    expect(useCloudProjectStore().current).toStrictEqual(cloudProject("opened"));
    expect(useCloudProjectStore().dialog).toBe("share");
  });

  test("a verification change of the same user keeps it", async () => {
    const user = await launchWithCloudProject();
    user.value = accountUser("first", false);
    await flushPromises();
    user.value = accountUser("first");
    await flushPromises();

    expect(useCloudProjectStore().current).toStrictEqual(cloudProject("opened"));
    expect(useCloudProjectStore().dialog).toBe("share");
  });

  test.each([
    { change: "signing out", nextUser: parseNull, linked: undefined },
    {
      change: "another account signing in",
      nextUser: (): LauncherUser => accountUser("second"),
      linked: undefined,
    },
    {
      change: "a token refresh",
      nextUser: (): LauncherUser => accountUser("first"),
      linked: cloudProject("loading"),
    },
  ])("$change during a load", async ({ nextUser, linked }) => {
    const user = await launchWithCloudProject();
    const load = pendingLoad();
    const loading = useCloudProjectStore().trackLoad(async () => {
      await load.promise;
    }, cloudProject("loading"));
    user.value = nextUser();
    await flushPromises();
    load.resolve();
    await loading;

    expect(useCloudProjectStore().current).toStrictEqual(linked);
  });
});
