<script setup lang="ts">
import { DOT_MODES } from "@ogw_front/composables/feature_dots";
import GlassCard from "@ogw_front/components/GlassCard.vue";
import { useFeaturesStore } from "@ogw_front/stores/features";
import { useLanguage } from "@ogw_front/composables/language";

const DOT_LABELS = {
  viewed: "preferences.dotsViewed",
  nextLaunch: "preferences.dotsNextLaunch",
  off: "preferences.dotsOff",
} as const;

const featuresStore = useFeaturesStore();
const { setDotMode } = featuresStore;
const { t: translate } = useNuxtApp().$i18n;
const { language, languages, setLanguage } = useLanguage();
</script>

<template>
  <v-menu :close-on-content-click="false" location="bottom end">
    <template #activator="{ props }">
      <v-btn
        v-bind="props"
        variant="text"
        icon="ph-gear"
        size="small"
        :aria-label="translate('preferences.title')"
        data-testid="preferencesButton"
      />
    </template>
    <GlassCard variant="panel" padding="pa-4" rounded="lg" class="mt-2" data-testid="preferences">
      <v-radio-group
        :model-value="language"
        :label="translate('preferences.language')"
        density="compact"
        hide-details
        class="mb-3"
        data-testid="languagePreference"
        @update:model-value="setLanguage"
      >
        <v-radio v-for="{ code, name } in languages" :key="code" :label="name" :value="code" />
      </v-radio-group>
      <v-radio-group
        :model-value="featuresStore.dotMode"
        :label="translate('preferences.dots')"
        density="compact"
        hide-details
        data-testid="dotsPreference"
        @update:model-value="setDotMode"
      >
        <v-radio
          v-for="mode in DOT_MODES"
          :key="mode"
          :label="translate(DOT_LABELS[mode])"
          :value="mode"
        />
      </v-radio-group>
    </GlassCard>
  </v-menu>
</template>
