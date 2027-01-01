// Third party imports
import { type Ref, computed, ref, shallowRef } from "vue";
import { Status } from "@ogw_front/utils/status";
import { flushPromises } from "@vue/test-utils";
import { useInfraStore } from "@ogw_front/stores/infra";
import { vi } from "vitest";

// Local imports
import {
  LAUNCHER_STUB,
  type LauncherUser,
  NUXT_PAGE_STUB,
  launcherUser,
  mockAppLauncherDependencies,
  mockLauncherAuth,
} from "@vease_tests/utils/app_shell_harness";
import { LINK, visit } from "@vease_tests/utils/project_link_harness";
import AppLauncher from "@vease/components/Layout/AppLauncher.vue";
import { mountWithPlugins } from "@vease_tests/utils";
import { parseNull } from "@vease_tests/utils/null_value";
import { startCloudProjects } from "@vease_tests/utils/cloud_projects_harness";

const stubs = { NuxtPage: NUXT_PAGE_STUB, Launcher: LAUNCHER_STUB, AuthWrapper: true };

interface LaunchedLink {
  signIn: (emailVerified?: boolean) => Promise<void>;
  signOut: () => Promise<void>;
  // The saved session could not sign the user in
  endAutoLogin: () => Promise<void>;
  connect: () => Promise<void>;
}

function driveLauncher(
  user: Ref<LauncherUser | null>,
  isAutoLoginPending: Ref<boolean>,
): LaunchedLink {
  return {
    signIn: async (emailVerified = true): Promise<void> => {
      user.value = { ...launcherUser(), uid: "first", emailVerified };
      await flushPromises();
    },
    signOut: async (): Promise<void> => {
      user.value = parseNull();
      await flushPromises();
    },
    endAutoLogin: async (): Promise<void> => {
      isAutoLoginPending.value = false;
      await flushPromises();
    },
    connect: async (): Promise<void> => {
      for (const microservice of useInfraStore().microservices) {
        microservice.status = Status.CONNECTED;
      }
      await flushPromises();
    },
  };
}

// Launches the app on a project link, while the saved session is being restored. Requires the test
// File to vi.mock the modules of mockAppLauncherDependencies
async function launchLink(): Promise<LaunchedLink> {
  startCloudProjects();
  mockAppLauncherDependencies(Status.CREATED);
  const user = shallowRef<LauncherUser | null>(parseNull());
  const isAutoLoginPending = ref(true);
  mockLauncherAuth({
    isUserAuthenticated: computed(() => user.value?.emailVerified === true),
    isAutoLoginPending,
    user,
  });
  useInfraStore().register_microservice({
    $id: "back",
    status: Status.NOT_CONNECTED,
    connect: vi.fn<() => void>(),
  });
  visit(LINK);
  mountWithPlugins(AppLauncher, { global: { stubs } });
  await flushPromises();
  return driveLauncher(user, isAutoLoginPending);
}

export { launchLink };
