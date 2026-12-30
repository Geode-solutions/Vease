<script setup lang="ts">
import type { PackageName, PackageVersion } from "@ogw_front/types/server";
import { getBackStore, getInfraStore } from "@vease/utils/external_stores";
import CopyButton from "@ogw_front/components/CopyButton.vue";
import ExternalAccess from "@vease/components/ExternalAccess.vue";
import PageHeader from "@vease/components/Layout/PageHeader.vue";
import { Status } from "@ogw_front/utils/status";
import UpdateSettings from "@vease/components/Updater/UpdateSettings.vue";
import { isUpdaterAvailable } from "@vease/stores/updater";
import { runFunctionWhenMicroservicesConnected } from "@ogw_front/composables/run_function_when_microservices_connected";
import { useAppStore } from "@ogw_front/stores/app";
import { useViewerStore } from "@ogw_front/stores/viewer";
import vease_back_schemas from "@geode/vease-back/vease_back_typed_schemas.js";
import vease_viewer_schemas from "@geode/vease-viewer/vease_viewer_typed_schemas.js";

// A package and its version, as the back lists them
interface PackageVersionEntry {
  package: PackageName;
  version: PackageVersion;
}

const version = useRuntimeConfig().public.VERSION;
const appStore = useAppStore();
const updaterAvailable = isUpdaterAvailable();
const backStore = getBackStore();
const viewerStore = useViewerStore();

const back_version = ref("");
const viewer_version = ref("");

const infraStore = getInfraStore();
const packages_versions = ref<PackageVersionEntry[]>([]);

const microservices = computed(() =>
  infraStore.microservices.map((store) => ({
    name: store.$id.charAt(0).toUpperCase() + store.$id.slice(1),
    package: `vease-${store.$id}`,
    version: store.version,
    status: store.status,
  })),
);

function get_packages_versions(): void {
  const schema = vease_back_schemas.vease_back.packages_versions;
  backStore.request(
    { schema },
    {
      response_function: (response) => {
        packages_versions.value = response.packages_versions;
      },
    },
  );
}

runFunctionWhenMicroservicesConnected(() => {
  get_packages_versions();
  for (const store of infraStore.microservices) {
    if (store.$id === "back") {
      store.get_version?.(vease_back_schemas.vease_back.microservice_version);
    } else if (store.$id === "viewer") {
      store.get_version?.(vease_viewer_schemas.vease_viewer.microservice_version);
    } else if (typeof store.get_version === "function") {
      store.get_version();
    }
  }
});
</script>

<template>
  <v-card flat color="transparent" class="d-flex flex-column fill-height">
    <div class="px-8 pt-8 pb-2">
      <PageHeader title="Infos" class="mb-6" />
    </div>

    <div class="flex-grow-1 overflow-y-auto px-8 pb-8 infos-content">
      <v-row>
        <v-col cols="12" md="6" class="d-flex flex-column ga-4">
          <v-card flat border rounded="xl">
            <v-card-title class="d-flex align-center">
              <v-icon icon="ph-app-window" size="20" class="mr-2 text-primary" />App</v-card-title
            >
            <v-card-text>
              <p class="mb-2">
                Version:
                <a
                  :href="
                    'https://github.com/Geode-solutions/Vease/releases/' +
                    (version !== 'latest' ? 'tag/v' : '') +
                    version
                  "
                  target="_blank"
                  rel="noopener"
                  class="text-primary text-no-wrap"
                  >{{ version }}<v-icon icon="ph-arrow-square-out" size="x-small" class="ml-1"
                /></a>
              </p>
              <div class="d-flex align-center">
                <span class="text-truncate">URL: {{ appStore.base_url }}</span>
                <CopyButton
                  :text="appStore.base_url"
                  label="Copy URL"
                  :icon-size="18"
                  size="small"
                  class="ml-1"
                />
              </div>
            </v-card-text>
          </v-card>

          <ExternalAccess />

          <UpdateSettings v-if="updaterAvailable" />

          <v-card flat border rounded="xl">
            <v-card-title class="d-flex align-center">
              <v-icon icon="ph-lifebuoy" size="20" class="mr-2 text-primary" />Support</v-card-title
            >
            <v-card-text>
              <p class="mb-4">
                Vease is an open-source project.
                <br />
                Copyright © 2019 - {{ new Date().getFullYear() }} — Geode-solutions SAS. All rights
                reserved.
              </p>
              <p class="mb-4">
                The videos of the features show a model adapted from the
                <a
                  href="https://doi.org/10.21420/PDRP-WS09"
                  target="_blank"
                  rel="noopener"
                  class="text-primary"
                  >3D geological model of the Pukekohe area</a
                >, © GNS Science 2022, under
                <a
                  href="https://creativecommons.org/licenses/by/4.0/"
                  target="_blank"
                  rel="noopener"
                  class="text-primary text-no-wrap"
                  >CC BY 4.0</a
                >.
              </p>
              <v-btn
                href="https://github.com/Geode-solutions/Vease/issues/new"
                target="_blank"
                rel="noopener"
                prepend-icon="ph-github-logo"
                append-icon="ph-arrow-square-out"
                color="primary"
                variant="tonal"
                rounded="pill"
                >Report an issue</v-btn
              >
            </v-card-text>
          </v-card>
        </v-col>

        <v-col cols="12" md="6" class="d-flex flex-column ga-4">
          <v-card flat border rounded="xl">
            <v-card-title class="d-flex align-center">
              <v-icon
                icon="ph-hard-drives"
                size="20"
                class="mr-2 text-primary"
              />Microservices</v-card-title
            >
            <v-table density="compact" class="bg-transparent">
              <thead>
                <tr>
                  <th class="text-medium-emphasis">Name</th>
                  <th class="text-medium-emphasis">Version</th>
                  <th class="text-medium-emphasis">Status</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="microservice in microservices" :key="microservice.name">
                  <td>{{ microservice.name }}</td>
                  <td>
                    <a
                      :href="`https://pypi.org/project/${microservice.package}/${microservice.version}/`"
                      target="_blank"
                      rel="noopener"
                      class="text-primary text-no-wrap"
                      >{{ microservice.version
                      }}<v-icon icon="ph-arrow-square-out" size="x-small" class="ml-1"
                    /></a>
                  </td>
                  <td>
                    <v-tooltip :text="`Microservice is ${microservice.status}`" location="right">
                      <template v-slot:activator="{ props }">
                        <v-icon
                          v-if="microservice.status == Status.NOT_CONNECTED"
                          v-bind="props"
                          icon="ph-x-circle"
                          color="error"
                        />
                        <v-progress-circular
                          v-else-if="microservice.status == Status.CONNECTING"
                          v-bind="props"
                          indeterminate
                          size="20"
                          width="2"
                        />
                        <v-icon
                          v-else-if="microservice.status == Status.CONNECTED"
                          v-bind="props"
                          icon="ph-check-circle"
                          color="success"
                        />
                      </template>
                    </v-tooltip>
                  </td>
                </tr>
              </tbody>
            </v-table>
          </v-card>

          <v-card flat border rounded="xl">
            <v-card-title class="d-flex align-center">
              <v-icon icon="ph-package" size="20" class="mr-2 text-primary" />Internal
              dependencies</v-card-title
            >
            <v-table density="compact" class="bg-transparent">
              <thead>
                <tr>
                  <th class="text-medium-emphasis">Package</th>
                  <th class="text-medium-emphasis">Version</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="pkg in packages_versions" :key="pkg.package">
                  <td>{{ pkg.package }}</td>
                  <td>
                    <a
                      :href="'https://pypi.org/project/' + pkg.package + '/' + pkg.version + '/'"
                      target="_blank"
                      rel="noopener"
                      class="text-primary text-no-wrap"
                      >{{ pkg.version
                      }}<v-icon icon="ph-arrow-square-out" size="x-small" class="ml-1"
                    /></a>
                  </td>
                </tr>
              </tbody>
            </v-table>
          </v-card>
        </v-col>
      </v-row>
    </div>
  </v-card>
</template>

<style scoped>
.infos-content {
  min-height: 0;
}
td,
th {
  text-align: left;
}
</style>
