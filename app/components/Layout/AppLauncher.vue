<script setup lang="ts">
import markDarkUrl from "@geode/style/logos/mark-dark.svg";
import markLightUrl from "@geode/style/logos/mark-light.svg";

import Launcher from "@ogw_front/components/Launcher.vue";
import { Status } from "@ogw_front/utils/status";
import { runFunctionWhenMicroservicesConnected } from "@ogw_front/composables/run_function_when_microservices_connected";

import AuthWrapper from "@vease/components/Auth/Wrapper.vue";
import { getInfraStore } from "@vease/utils/external_stores";
import { useAuth } from "@vease/composables/auth";
import { useCloudAccess } from "@vease/composables/cloud_access";
import { useColorTheme } from "@vease/composables/color_theme";
import { useExtensions } from "@vease/composables/extensions";
import { useTerms } from "@vease/composables/terms";
import { useUsage } from "@vease/composables/usage";

const infraStore = getInfraStore();
const { requireLogin } = useAppConfig().vease;
const { updateExtensions } = useExtensions();
const { isUserAuthenticated, isAutoLoginPending, user } = useAuth();
const { checkTerms, resetTerms } = useTerms();
const { isDark } = useColorTheme();
const logo = computed(() => (isDark.value ? markDarkUrl : markLightUrl));

// Token sent to the Cloud API on launch; it expires after an hour, reloading the page gets a new one.
// The launcher starts the app as soon as it gets one
const authToken = ref<string>();
// The app starts only for a verified user who accepted the terms of use in force
const { isCloudAccessAllowed: canLaunch } = useCloudAccess();

// Watches the verification too: it can change without a new user object
watch(
  [user, isUserAuthenticated],
  async ([newUser, isVerified]) => {
    resetTerms();
    if (newUser && isVerified) {
      await checkTerms();
    }
  },
  { immediate: true },
);

// After the terms: without network, an expired token cannot be refreshed. The terms check then shows its error, and
// A successful retry gets the token here
watch(
  canLaunch,
  async (isReady) => {
    authToken.value = undefined;
    if (isReady) {
      authToken.value = await user.value?.getIdToken();
    }
  },
  { immediate: true },
);

watch(
  canLaunch,
  (isReady) => {
    if (isReady) {
      runFunctionWhenMicroservicesConnected(updateExtensions);
    }
  },
  { immediate: true },
);

// The launcher is where the app gets created: report the session from here, once per launch
useUsage();
</script>
<template>
  <!-- NuxtPage is always rendered (Nuxt warns otherwise): the page itself only mounts once the infra is created.
  The island clips its content for the viewer: the launcher scrolls instead, so a short window still reaches
  The load button of the account card -->
  <NuxtPage v-slot="{ Component }">
    <div
      v-if="infraStore.status != Status.CREATED"
      class="launcher-scroll"
      data-testid="launcherScroll"
    >
      <Launcher
        class="launcher-centered"
        app-name="Vease"
        :logo="logo"
        :isUserAuthenticated="canLaunch"
        :auth-token="canLaunch ? authToken : undefined"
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
