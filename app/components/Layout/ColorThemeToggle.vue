<script setup lang="ts">
import FeatureTooltip from "@ogw_front/components/FeatureTooltip.vue";
import { THEME_FEATURE } from "@vease/utils/app_features";
import { useColorTheme } from "@vease/composables/color_theme";

const { isDark, toggleColorTheme } = useColorTheme();
</script>

<template>
  <v-btn
    variant="text"
    icon
    size="small"
    data-testid="colorThemeToggle"
    @click="toggleColorTheme()"
  >
    <v-icon :icon="isDark ? 'ph-sun' : 'ph-moon'" size="20" />
    <FeatureTooltip :feature="THEME_FEATURE" location="bottom" />
  </v-btn>
</template>
