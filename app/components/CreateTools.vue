<script setup lang="ts">
import FeatureInfoButton from "@ogw_front/components/Feature/InfoButton.vue";
import FeatureMark from "@ogw_front/components/Feature/Mark.vue";
import GlassCard from "@ogw_front/components/GlassCard.vue";
import { toolFeature } from "@vease/utils/app_features";
import { useFeatureTexts } from "@ogw_front/composables/feature_texts";
import { useFeaturesStore } from "@ogw_front/stores/features";
import { useUserInterfaceStore } from "@vease/stores/user_interface";

const featuresStore = useFeaturesStore();
const userInterfaceStore = useUserInterfaceStore();
const { featureText } = useFeatureTexts();
// Each active tool with its feature and texts
const tools = computed(() =>
  userInterfaceStore.activeTools.map((tool) => {
    const feature = toolFeature(tool);
    return { ...tool, feature: feature.id, text: featureText(feature) };
  }),
);
const selectedTool = ref<string | undefined>(undefined);
const openedTool = computed(() => tools.value.find(({ id }) => id === selectedTool.value));

function getToolComponent(toolId): unknown {
  return userInterfaceStore.toolsDefinitions.find((tool) => tool.id === toolId)?.component;
}

// The data the selected tool was opened with, from the object tree
const openedDataId = computed(() => {
  const { openedObject } = userInterfaceStore;
  if (openedObject === undefined || openedObject.toolId !== selectedTool.value) {
    return undefined;
  }
  return openedObject.dataId;
});

function handleSelectTool(toolId): void {
  userInterfaceStore.closeOpenedObject();
  selectedTool.value = toolId;
}

function handleBack(): void {
  userInterfaceStore.closeOpenedObject();
  selectedTool.value = undefined;
}

function handleToolCreated(): void {
  handleBack();
  userInterfaceStore.setShowCreateTools(false);
}

watch(
  () => userInterfaceStore.showCreateTools,
  (newVal) => {
    if (!newVal) {
      handleBack();
    }
  },
);

watch(
  () => userInterfaceStore.openedObject,
  (openedObject) => {
    if (openedObject) {
      selectedTool.value = openedObject.toolId;
    }
  },
  { immediate: true },
);

watch(
  () => openedTool.value?.feature,
  (feature) => {
    if (feature !== undefined) {
      featuresStore.markViewed(feature);
    }
  },
  { immediate: true },
);

function handleEscape(): void {
  if (userInterfaceStore.showCreateTools) {
    if (selectedTool.value) {
      selectedTool.value = undefined;
    } else {
      userInterfaceStore.setShowCreateTools(false);
    }
  }
}
</script>

<template>
  <v-card v-if="!selectedTool" flat color="transparent" class="d-flex flex-column h-100 w-100">
    <div class="pa-3 text-center">
      <div class="d-flex align-center justify-center">
        <v-icon start icon="ph-sparkle" class="me-2 mt-5 text-primary" size="18" />
        <h2 class="text-subtitle-1 font-weight-bold mb-0" style="line-height: 1.2">
          Create New Object
        </h2>
      </div>
      <p class="text-caption text-medium-emphasis mb-0">Choose a drawing tool to get started.</p>
    </div>

    <v-card-text class="pt-2 pb-6 flex-grow-1 overflow-y-auto px-3">
      <v-row density="compact">
        <v-col v-for="tool in tools" :key="tool.id" cols="12" class="d-flex pa-1">
          <GlassCard
            variant="ui"
            class="cursor-pointer flex-grow-1 custom-tool-card"
            padding="pa-2"
            :data-testid="'createToolCard-' + tool.id"
            :escapeFunction="handleEscape"
            @click="handleSelectTool(tool.id)"
          >
            <div class="d-flex align-center ga-2 w-100">
              <v-sheet
                class="d-flex align-center justify-center rounded-circle flex-shrink-0"
                color="rgba(var(--v-theme-primary), 0.12)"
                :width="36"
                :height="36"
                elevation="0"
                :style="{ transition: 'all 0.3s ease' }"
              >
                <v-icon
                  v-if="tool.iconType === 'icon'"
                  :icon="tool.iconSource"
                  size="18"
                  color="primary"
                />
                <v-img
                  v-else-if="tool.iconType === 'svg'"
                  :src="tool.iconSource"
                  :alt="tool.text.name + ' icon'"
                  height="18"
                  width="18"
                  contain
                  class="tool-svg-icon"
                />
              </v-sheet>
              <div class="min-w-0 flex-grow-1 text-left">
                <div class="text-caption font-weight-bold mb-1" style="line-height: 1.2">
                  {{ tool.text.name }}
                </div>
                <div
                  class="text-caption text-medium-emphasis text-wrap mt-0.5"
                  style="font-size: 0.72rem !important; line-height: 1.2"
                >
                  {{ tool.text.summary }}
                </div>
              </div>
            </div>
            <FeatureMark :target="tool.feature" />
          </GlassCard>
        </v-col>
      </v-row>
    </v-card-text>
  </v-card>

  <div v-else class="position-relative tool-component-wrapper pa-2 d-flex flex-column h-100">
    <div class="d-flex align-center justify-space-between position-sticky tool-actions">
      <GlassCard
        variant="panel"
        padding="pa-0"
        class="ma-0 back-btn rounded-circle"
        width="32"
        height="32"
      >
        <v-btn icon variant="text" size="small" @click="handleBack" class="w-100 h-100">
          <v-icon size="16">ph-arrow-left</v-icon>
        </v-btn>
      </GlassCard>
      <FeatureInfoButton v-if="openedTool" :feature="openedTool.feature" />
    </div>
    <GlassCard
      variant="panel"
      padding="pa-3"
      class="mt-2 flex-grow-1 overflow-hidden d-flex flex-column"
      :escapeFunction="handleEscape"
    >
      <component
        v-if="getToolComponent(selectedTool)"
        :is="getToolComponent(selectedTool)"
        :key="`${selectedTool}-${openedDataId ?? ''}`"
        :dataId="openedDataId"
        @close="handleBack"
        @created="handleToolCreated"
      />
      <v-alert v-else type="error" variant="tonal" class="ma-2 text-caption">
        Component not found for **{{ selectedTool }}**. Please check the plugin registration.
      </v-alert>
    </GlassCard>
  </div>
</template>

<style scoped>
.tool-actions {
  top: 0;
  z-index: 2;
}

.custom-tool-card {
  transition: all 0.2s ease-in-out;
}

.custom-tool-card:hover {
  transform: scale(1.02);
}

.tool-title {
  min-height: 2em;
  line-height: 1.2;
}

.tool-component-wrapper {
  min-height: 400px;
}

/* SVG tool icons are recolored to a flat tint: dark on light themes, light on dark themes. */
.tool-svg-icon :deep(.v-img__img) {
  filter: brightness(0) !important;
}

.v-theme--dark .tool-svg-icon :deep(.v-img__img) {
  filter: brightness(0) invert(1) !important;
}
</style>
