<script setup lang="ts">
import BrandMark from "@vease/components/Layout/BrandMark.vue";
import CloudMenuItems from "@vease/components/CloudProjects/MenuItems.vue";
import ColorThemeToggle from "@vease/components/Layout/ColorThemeToggle.vue";
import FeatureSearch from "@vease/components/Layout/FeatureSearch.vue";
import FeatureTooltip from "@ogw_front/components/FeatureTooltip.vue";
import GlassCard from "@ogw_front/components/GlassCard.vue";
import InfoTooltip from "@ogw_front/components/InfoTooltip.vue";
import PreferencesMenu from "@vease/components/Layout/PreferencesMenu.vue";
import SaveBeforeOpenDialog from "@vease/components/Layout/SaveBeforeOpenDialog.vue";
import { Status } from "@ogw_front/utils/status";
import ViewersLayoutSwitcher from "@ogw_front/components/Viewers/ViewersLayoutSwitcher.vue";
import { exportProject } from "@ogw_front/composables/project_manager";
import { getInfraStore } from "@vease/utils/external_stores";
import { useOpenProject } from "@vease/composables/open_project";
import { useUserInterfaceStore } from "@vease/stores/user_interface";

const userInterfaceStore = useUserInterfaceStore();
const infraStore = getInfraStore();
const { t: translate } = useNuxtApp().$i18n;
const { openProject, pendingChoice, choose } = useOpenProject();

// GlassCard stops the clicks the menu would close on: its actions close it
const showProjectMenu = ref(false);
const importFileInput = useTemplateRef("importFileInput");

function triggerImport(): void {
  showProjectMenu.value = false;
  importFileInput.value?.click();
}

function triggerExport(): void {
  showProjectMenu.value = false;
  userInterfaceStore.closeAllDrawers();
  exportProject();
}

function onImportFileSelected(event): void {
  const project = event.target.files?.[0];
  if (!project) {
    return;
  }
  if (!project.name.toLowerCase().endsWith(".vease")) {
    event.target.value = "";
    return;
  }
  openProject(project);
  event.target.value = "";
}
</script>

<template>
  <v-app-bar
    flat
    color="transparent"
    height="64"
    elevation="0"
    class="d-flex align-center w-100 top-bar"
    @mousedown.stop
  >
    <div class="brand-lockup d-flex align-center ga-3 mr-8">
      <BrandMark :size="32" />
      <h2 class="title-text brand-wordmark">Vease</h2>
    </div>

    <div class="d-flex ga-2">
      <v-menu v-model="showProjectMenu" transition="slide-y-transition">
        <template v-slot:activator="{ props }">
          <v-btn
            variant="text"
            v-bind="props"
            class="text-none font-weight-medium"
            prepend-icon="ph-folder-star"
            data-testid="projectMenuButton"
          >
            Project
            <v-icon end size="18">ph-caret-down</v-icon>
            <InfoTooltip
              :text="translate('topBar.projectTooltip')"
              opens="project"
              location="bottom"
              :disabled="showProjectMenu"
            />
          </v-btn>
        </template>
        <GlassCard variant="panel" padding="pa-1" rounded="lg" class="mt-2">
          <v-list density="compact" bg-color="transparent">
            <v-list-item
              prepend-icon="ph-download-simple"
              title="Import Project"
              class="rounded-md"
              data-testid="importProjectButton"
              @click="triggerImport()"
            >
              <FeatureTooltip feature="project.import" icon="ph-download-simple" location="right" />
            </v-list-item>
            <v-list-item
              prepend-icon="ph-upload-simple"
              title="Export Project"
              class="rounded-md"
              data-testid="exportProjectButton"
              @click="triggerExport()"
            >
              <FeatureTooltip feature="project.export" icon="ph-upload-simple" location="right" />
            </v-list-item>
            <CloudMenuItems @select="showProjectMenu = false" />
          </v-list>
        </GlassCard>
      </v-menu>
    </div>

    <v-spacer />
    <FeatureSearch />
    <v-spacer />

    <!-- Action Buttons -->
    <div class="d-flex align-center ga-3">
      <ViewersLayoutSwitcher class="mr-2" />
      <div class="d-flex">
        <ColorThemeToggle />
        <PreferencesMenu />
      </div>
      <v-btn
        data-testid="layoutImportButton"
        color="accent"
        variant="flat"
        rounded="pill"
        class="text-none px-6 font-weight-bold"
        :class="{ 'v-btn--active': userInterfaceStore.showStepper }"
        prepend-icon="ph-file-arrow-up"
        :disabled="!infraStore.microservices_connected"
        @click="userInterfaceStore.setShowStepper(!userInterfaceStore.showStepper)"
      >
        {{ translate("topBar.import") }}
        <InfoTooltip :text="translate('topBar.importTooltip')" opens="import" location="bottom" />
      </v-btn>
      <v-btn
        color="primary"
        variant="tonal"
        rounded="pill"
        class="text-none px-6 font-weight-bold"
        :class="{ 'v-btn--active': userInterfaceStore.showCreateTools }"
        data-testid="createButton"
        prepend-icon="ph-shapes"
        :disabled="!infraStore.microservices_connected"
        @click="userInterfaceStore.setShowCreateTools(!userInterfaceStore.showCreateTools)"
      >
        {{ translate("topBar.create") }}
        <InfoTooltip :text="translate('topBar.createTooltip')" opens="create" location="bottom" />
      </v-btn>
    </div>

    <input
      ref="importFileInput"
      type="file"
      accept=".vease"
      class="d-none"
      data-testid="importProjectInput"
      @change="onImportFileSelected"
    />
    <SaveBeforeOpenDialog :show="pendingChoice" @choose="choose" />
  </v-app-bar>
</template>

<style scoped>
:deep(.v-toolbar__content) {
  overflow: visible !important;
}

/* The mark is centered on the side bar column (80 px), the right edge aligns with the island */
.top-bar {
  padding-left: 24px;
  padding-right: var(--vease-shell-gutter);
}

.brand-wordmark {
  font-size: 1.6rem;
  line-height: 1;
  letter-spacing: -0.02em;
}
</style>
