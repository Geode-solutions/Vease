<script setup lang="ts">
import { importExtensionFile, importExtensionURL } from "@ogw_front/utils/extension";
import GlassCard from "@ogw_front/components/GlassCard.vue";
import type { MarketplaceExtension } from "@vease/types/marketplace_extension";
import { consola } from "consola";
import { useAppStore } from "@ogw_front/stores/app";
import { useInfraStore } from "@ogw_front/stores/infra";

import { useAuth } from "@vease/composables/auth";
import { useExtensions } from "@vease/composables/extensions";

interface Props {
  extension: MarketplaceExtension | null | undefined;
  pending: boolean;
}
const { extension, pending } = defineProps<Props>();

const MESSAGE_TIMEOUT = 5000;

const { downloadExtension } = useExtensions();
const { user } = useAuth();
const appStore = useAppStore();
const infraStore = useInfraStore();

const installing = ref(false);
const installError = ref("");
const installSuccess = ref("");
const installed = computed(() => {
  if (!extension || !appStore.getExtension(extension.id)) {
    return false;
  }
  return true;
});

async function installSelectedExtension(): Promise<void> {
  if (!extension) {
    return;
  }

  installError.value = "";
  installSuccess.value = "";
  installing.value = true;

  try {
    const urlHandler = await downloadExtension(extension.id);
    // Running the installed extension spawns its process: the server checks the user's token first
    await importExtensionURL(urlHandler, await user.value?.getIdToken());
    // The import does not reject when the extension fails to load: the failure is recorded instead.
    // Only this extension matters here, so its id is looked up in the failed list.
    const failure = appStore.getFailedExtensions().find(({ id }) => id === extension.id);
    if (failure) {
      installError.value = failure.message;
    } else {
      installSuccess.value = "Extension installed successfully!";
    }
  } catch (error) {
    consola.error(error);
    installError.value = error instanceof Error ? error.message : "Failed to install extension.";
  } finally {
    installing.value = false;
    setTimeout(() => {
      installSuccess.value = "";
      installError.value = "";
    }, MESSAGE_TIMEOUT);
  }
}
</script>
<template>
  <GlassCard
    variant="ui"
    padding="pa-0"
    class="d-flex flex-column fill-height relative overflow-hidden"
    style="min-height: 0"
  >
    <template v-if="extension">
      <v-sheet color="transparent" class="pa-6 pa-sm-8 border-b details-header">
        <v-sheet
          color="transparent"
          class="d-flex flex-column flex-sm-row align-center align-sm-start text-center text-sm-left"
        >
          <v-avatar
            color="rgba(var(--v-theme-primary), 0.12)"
            size="96"
            rounded="xl"
            class="mb-4 mb-sm-0 mr-sm-6 border flex-shrink-0"
          >
            <v-icon icon="ph-puzzle-piece" size="48" color="primary"></v-icon>
          </v-avatar>

          <v-sheet color="transparent" class="flex-grow-1 w-100" style="min-width: 0">
            <v-sheet
              color="transparent"
              class="d-flex flex-column flex-sm-row align-center mb-2 justify-center justify-sm-start"
            >
              <h1
                class="text-h5 text-sm-h4 font-weight-bold mb-2 mb-sm-0 mr-sm-4"
                style="word-break: break-word"
              >
                {{ extension.id }}
              </h1>
              <v-chip size="small" variant="outlined" color="primary" class="font-weight-medium">
                v{{ extension.version }}
              </v-chip>
            </v-sheet>

            <v-sheet color="transparent" class="text-subtitle-1 text-medium-emphasis mb-4">
              Marketplace Extension
            </v-sheet>

            <v-sheet
              color="transparent"
              class="d-flex align-center justify-center justify-sm-start ga-3 mt-4"
            >
              <v-btn
                color="accent"
                variant="flat"
                prepend-icon="ph-download-simple"
                rounded="pill"
                class="text-none px-6 font-weight-bold"
                :loading="installing"
                @click="installSelectedExtension"
                :disabled="installed"
              >
                <span v-if="installed">Already installed</span>
                <span v-else>Install Extension</span>
              </v-btn>
            </v-sheet>

            <v-slide-y-transition>
              <v-alert
                v-if="installSuccess"
                type="success"
                density="compact"
                variant="tonal"
                class="mt-4 text-caption"
              >
                {{ installSuccess }}
              </v-alert>
            </v-slide-y-transition>

            <v-slide-y-transition>
              <v-alert
                v-if="installError"
                type="error"
                density="compact"
                variant="tonal"
                class="mt-4 text-caption"
              >
                {{ installError }}
              </v-alert>
            </v-slide-y-transition>
          </v-sheet>
        </v-sheet>
      </v-sheet>

      <v-sheet
        color="transparent"
        class="flex-grow-1 pa-6 pa-sm-8 overflow-y-auto custom-scrollbar"
      >
        <h3 class="text-h6 font-weight-semibold mb-4 d-flex align-center">
          <v-icon icon="ph-file-text" class="mr-2 text-primary" size="24"></v-icon>
          Details
        </h3>
        <v-sheet color="transparent" class="readme-content text-body-1 text-medium-emphasis">
          <v-sheet
            v-if="extension.readme"
            color="transparent"
            style="white-space: pre-wrap; line-height: 1.6"
          >
            {{ extension.readme }}
          </v-sheet>
          <v-sheet v-else color="transparent" class="text-center py-10 opacity-60">
            <p>No README provided for this extension.</p>
          </v-sheet>
        </v-sheet>
      </v-sheet>
    </template>

    <v-sheet
      v-else-if="pending"
      color="transparent"
      class="fill-height d-flex flex-column align-center justify-center text-center pa-6"
    >
      <v-progress-circular indeterminate color="primary" size="64" class="mb-4" />
      <h2 class="text-h6 font-weight-medium text-medium-emphasis">
        Loading marketplace content...
      </h2>
    </v-sheet>

    <v-sheet
      v-else
      color="transparent"
      class="fill-height d-flex flex-column align-center justify-center text-center pa-6"
    >
      <v-sheet
        class="mx-auto mb-6 d-flex align-center justify-center"
        rounded="circle"
        color="rgba(var(--v-theme-primary), 0.08)"
        width="120"
        height="120"
      >
        <v-icon icon="ph-storefront" size="64" color="primary"></v-icon>
      </v-sheet>
      <h2 class="text-h5 font-weight-medium mb-2">Marketplace</h2>
      <p class="text-body-1 text-medium-emphasis">
        Select an extension from the list to view its details and install it.
      </p>
    </v-sheet>
  </GlassCard>
</template>

<style scoped>
.details-header {
  background: rgba(var(--v-theme-on-surface), 0.04) !important;
}

.custom-scrollbar::-webkit-scrollbar {
  width: 8px;
}
.custom-scrollbar::-webkit-scrollbar-track {
  background: transparent;
}
.custom-scrollbar::-webkit-scrollbar-thumb {
  background: rgba(var(--v-theme-on-surface), 0.2);
  border-radius: 4px;
}
.custom-scrollbar::-webkit-scrollbar-thumb:hover {
  background: rgba(var(--v-theme-on-surface), 0.4);
}
</style>
