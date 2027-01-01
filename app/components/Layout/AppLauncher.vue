<script setup lang="ts">
import markDarkUrl from "@geode/style/logos/mark-dark.svg";
import markLightUrl from "@geode/style/logos/mark-light.svg";

import Launcher from "@ogw_front/components/Launcher.vue";
import { Status } from "@ogw_front/utils/status";
import { runFunctionWhenMicroservicesConnected } from "@ogw_front/composables/run_function_when_microservices_connected";

import AuthWrapper from "@vease/components/Auth/Wrapper.vue";
import { getInfraStore } from "@vease/utils/external_stores";
import { useAuth } from "@vease/composables/auth";
import { useCloudProjectStore } from "@vease/stores/cloud_project";
import { useColorTheme } from "@vease/composables/color_theme";
import { useExtensions } from "@vease/composables/extensions";
import { useProjectLink } from "@vease/composables/project_link";
import { verifiedIdToken } from "@vease/utils/verified_login";

const infraStore = getInfraStore();
const { requireLogin } = useAppConfig().vease;
const { updateExtensions } = useExtensions();
const { isUserAuthenticated, isAutoLoginPending, user } = useAuth();
const { isDark } = useColorTheme();
const cloudProjectStore = useCloudProjectStore();
const { openLinkedProject, askToSignIn } = useProjectLink();
const logo = computed(() => (isDark.value ? markDarkUrl : markLightUrl));

/* The app needs the infra, and a signed in user when the login is required. A `?cloud_url=` link
   connects at once: the login form stays until the user signs in, and comes back on a logout */
const isAppShown = computed(
  () => infraStore.status === Status.CREATED && (!requireLogin || isUserAuthenticated.value),
);

// Token sent to the Cloud API on launch; it expires after an hour, reloading the page gets a new one.
// Only for a verified user: the launcher starts the app as soon as it gets one
const authToken = ref<string>();

// Watches the verification too: it can change without a new user object
watch(
  [user, isUserAuthenticated],
  async ([newUser, isVerified], [oldUser]) => {
    /* The cloud project belongs to an account: unlinked on a sign out, or when another one signs in
       without it. Before any await, so nothing runs with the project of the previous account */
    if (!newUser || (oldUser && oldUser.uid !== newUser.uid)) {
      cloudProjectStore.forgetAccount();
    }
    const verifiedUser = isVerified ? newUser : undefined;
    if (!verifiedUser) {
      authToken.value = undefined;
      return;
    }
    authToken.value = await verifiedIdToken(verifiedUser);
    runFunctionWhenMicroservicesConnected(updateExtensions);
    runFunctionWhenMicroservicesConnected(openLinkedProject);
  },
  { immediate: true },
);

// Without the login form, a project link would wait for a sign in nobody asks for. The restored session
// Can still sign the user in
if (!requireLogin) {
  watch(
    isAutoLoginPending,
    (isPending) => {
      if (!isPending) {
        runFunctionWhenMicroservicesConnected(askToSignIn);
      }
    },
    { immediate: true },
  );
}
</script>
<template>
  <!-- NuxtPage is always rendered (Nuxt warns otherwise): the page itself only mounts once
  isAppShown. The island clips its content for the viewer: the launcher scrolls instead, so a
  short window still reaches the load button of the account card -->
  <NuxtPage v-slot="{ Component }">
    <div v-if="!isAppShown" class="launcher-scroll" data-testid="launcherScroll">
      <Launcher
        class="launcher-centered"
        app-name="Vease"
        :logo="logo"
        :isUserAuthenticated="isUserAuthenticated"
        :auth-token="authToken"
        :require-auth="requireLogin"
        :is-auth-pending="isAutoLoginPending"
        load-button-in-auth-slot
      >
        <template #auth="{ showLoadButton, loadApp }">
          <AuthWrapper :show-load-button="showLoadButton" @load-app="loadApp" />
        </template>
      </Launcher>
    </div>
    <component :is="Component" v-else style="z-index: 1" class="fill-height" />
  </NuxtPage>
</template>

<style scoped>
.launcher-scroll {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
}

/* At least the height of the island, not exactly it: the account card sits in the middle of the page, and a short
   window still scrolls to the top of the card instead of cutting it off */
.launcher-centered {
  min-height: 100%;
  display: flex;
  align-items: center;
}
</style>
