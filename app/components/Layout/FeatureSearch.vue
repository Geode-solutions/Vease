<script setup lang="ts">
import type { Feature } from "@ogw_front/types/features";
import FeatureInfoButton from "@ogw_front/components/Feature/InfoButton.vue";
import SearchBar from "@ogw_front/components/SearchBar.vue";
import { getInfraStore } from "@vease/utils/external_stores";
import { useFeatureSearch } from "@vease/composables/feature_search";
import { useFeatureTexts } from "@ogw_front/composables/feature_texts";
import { useFeaturesStore } from "@ogw_front/stores/features";
import { useOpenFeature } from "@vease/composables/open_feature";
import { useUserInterfaceStore } from "@vease/stores/user_interface";

const MAX_RESULTS = 6;

const featuresStore = useFeaturesStore();
const userInterfaceStore = useUserInterfaceStore();
const infraStore = getInfraStore();
const { t: translate } = useNuxtApp().$i18n;
const { featureText } = useFeatureTexts();
const { search } = useFeatureSearch();
const openFeature = useOpenFeature();

const root = useTemplateRef<HTMLElement>("root");
const query = ref("");
const open = ref(false);
const searched = computed(() => query.value.trim());
const results = computed(() =>
  search(searched.value)
    .slice(0, MAX_RESULTS)
    .map((feature) => ({ feature, text: featureText(feature) })),
);
// Every feature needs the back-end and the viewer
const ready = computed(() => infraStore.microservices_connected);

function highlight(feature?: Feature): void {
  featuresStore.highlighted = feature?.id;
}

function close(): void {
  open.value = false;
  highlight();
}

// Without the focus, Escape reaches the panel that opens
function leave(): void {
  close();
  query.value = "";
  if (document.activeElement instanceof HTMLElement) {
    document.activeElement.blur();
  }
}

function onEscape(event: KeyboardEvent): void {
  if (open.value && searched.value) {
    event.stopPropagation();
    close();
  }
}

function select(feature: Feature): void {
  if (!ready.value) {
    return;
  }
  leave();
  void openFeature(feature);
}

function selectFirst(): void {
  const [first] = results.value;
  if (first) {
    select(first.feature);
  }
}

function askAI(): void {
  userInterfaceStore.askChat(searched.value);
  leave();
}

// The arrows go from the field to the results and back
function moveFocus(step: 1 | -1): void {
  const stops = [
    ...(root.value?.querySelectorAll<HTMLElement>("input, [data-search-result]") ?? []),
  ];
  const current = stops.findIndex(
    (stop) =>
      stop === document.activeElement || stop.parentElement?.contains(document.activeElement),
  );
  stops[(current + step + stops.length) % stops.length]?.focus();
}

function onFocusOut({ relatedTarget }: FocusEvent): void {
  // The card of a result is not in the page under it
  const stays =
    relatedTarget instanceof Element &&
    (root.value?.contains(relatedTarget) === true ||
      relatedTarget.closest("[data-feature-card]") !== null);
  if (!stays) {
    close();
  }
}

// The result under the mouse may be gone, without any mouseleave. Once closed, the highlight is not the one of the search:
// It shows the way to the chosen feature
watch(results, () => {
  if (open.value) {
    highlight();
  }
});
onBeforeUnmount(close);
</script>

<template>
  <div
    ref="root"
    :class="$style.search"
    role="search"
    @focusout="onFocusOut"
    @keydown.down.prevent="moveFocus(1)"
    @keydown.up.prevent="moveFocus(-1)"
    @keydown.esc="onEscape"
  >
    <SearchBar
      v-model="query"
      :placeholder="translate('featureSearch.placeholder')"
      :aria-label="translate('featureSearch.placeholder')"
      single-line
      clearable
      rounded="pill"
      data-testid="featureSearch"
      @focus="open = true"
      @update:model-value="open = true"
      @keydown.enter.prevent="selectFirst()"
    />
    <v-card
      v-if="open && searched"
      :class="$style.results"
      color="surface"
      elevation="8"
      rounded="lg"
      data-testid="featureSearchResults"
      @mousedown.stop
    >
      <p v-if="!ready" class="text-body-small text-medium-emphasis ma-0 px-4 pt-3">
        {{ translate("featureSearch.notReady") }}
      </p>
      <div
        v-for="{ feature, text } in results"
        :key="feature.id"
        :class="$style.result"
        @mouseenter="highlight(feature)"
        @mouseleave="highlight()"
        @focusin="highlight(feature)"
      >
        <button
          type="button"
          data-search-result
          :class="$style.choice"
          :aria-disabled="!ready"
          :data-testid="`featureSearchResult-${feature.id}`"
          @click="select(feature)"
        >
          <v-icon v-if="feature.icon?.startsWith('ph-')" :icon="feature.icon" size="22" />
          <v-img
            v-else-if="feature.icon"
            :src="feature.icon"
            width="22"
            height="22"
            class="flex-grow-0"
          />
          <span :class="$style.text">
            <strong class="d-block text-truncate">{{ text.name }}</strong>
            <span :class="[$style.description, 'd-block text-truncate']">{{ text.summary }}</span>
          </span>
        </button>
        <FeatureInfoButton
          :feature="feature.id"
          listed
          location="end"
          :data-testid="`featureSearchDetails-${feature.id}`"
        />
      </div>
      <div v-if="results.length === 0" class="pa-4">
        <p class="ma-0 mb-3">{{ translate("featureSearch.noResult") }}</p>
        <v-btn
          data-search-result
          color="accent"
          variant="flat"
          rounded="pill"
          prepend-icon="ph-chat"
          class="text-none font-weight-bold"
          data-testid="featureSearchAskAI"
          @click="askAI()"
        >
          {{ translate("featureSearch.askAI") }}
        </v-btn>
      </div>
    </v-card>
  </div>
</template>

<style module>
.search {
  position: relative;
  flex: 0 1 340px;
  min-width: 160px;
  margin: 0 16px;
}
/* Over the panels of the app, under its dialogs */
.results {
  position: absolute !important;
  z-index: 10;
  top: calc(100% + 6px);
  left: 0;
  width: 100%;
  min-width: 340px;
  padding: 4px;
}
.result {
  display: flex;
  align-items: center;
  border-radius: var(--vease-radius-control);
}
.result:hover,
.result:focus-within {
  background: rgba(var(--v-theme-on-surface), 0.08);
}
.choice {
  display: flex;
  flex: 1 1 auto;
  align-items: center;
  gap: 12px;
  min-width: 0;
  padding: 8px 12px;
  border: 0;
  border-radius: inherit;
  background: none;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.choice[aria-disabled="true"] {
  opacity: 0.5;
  cursor: default;
}
.text {
  min-width: 0;
}
.description {
  font-size: 0.8rem;
}
</style>
