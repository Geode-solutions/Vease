<script setup lang="ts">
import {
  type ActivityEntryId,
  MAX_ENTRIES,
  isFailure,
  useActivityStore,
} from "@ogw_front/stores/activity";
import { type ViewerId, useViewersStore } from "@ogw_front/stores/viewers";
import {
  matchesSearch,
  sortSources,
  sortViewers,
  viewerLabel,
} from "@vease/utils/activity_display";
import ActionButton from "@ogw_front/components/ActionButton.vue";
import ActivityRow from "@vease/components/activity/ActivityRow.vue";
import type { Label } from "@ogw_front/types/ui";
import type { MicroserviceId } from "@ogw_front/types/identifiers";
import ResizablePiP from "@vease/components/Layout/ResizablePiP.vue";
import SearchBar from "@ogw_front/components/SearchBar.vue";
import { useActivityFollow } from "@vease/composables/activity_follow";
import { useNow } from "@vueuse/core";
import { useUserInterfaceStore } from "@vease/stores/user_interface";

type StatusFilter = "all" | "running" | "errors";

const NOW_INTERVAL_MS = 100;
const STATUS_OPTIONS: { value: StatusFilter; title: Label }[] = [
  { value: "all", title: "All" },
  { value: "running", title: "Running" },
  { value: "errors", title: "Errors" },
];

const userInterfaceStore = useUserInterfaceStore();
const activityStore = useActivityStore();
const viewersStore = useViewersStore();
// The clock only ticks while a request runs: the history rows keep their own duration
const { now, pause, resume } = useNow({ interval: NOW_INTERVAL_MS, controls: true });

const hiddenSources = ref(new Set<MicroserviceId>());
// One viewer, or all of them; the requests to every viewer have no viewer and always stay shown
const ALL_VIEWERS = "all";
const shownViewer = ref<ViewerId>(ALL_VIEWERS);
const statusFilter = ref<StatusFilter>("all");
// Vuetify sets a cleared field to null
const search = ref<string | null>("");
// The search field only shows once asked for, like the search of the objects tree
const showSearch = ref(false);
const searchCapsule = useTemplateRef<HTMLElement>("searchCapsule");
const expandedIds = ref(new Set<ActivityEntryId>());

const sources = computed(() => sortSources(activityStore.entries.map((entry) => entry.source)));
const viewerIds = computed(() =>
  sortViewers(
    activityStore.entries.flatMap((entry) => entry.viewer_id ?? []),
    viewersStore.viewerIdList,
  ),
);
const viewerItems = computed(() => [
  { title: "All viewers", value: ALL_VIEWERS },
  ...viewerIds.value.map((viewerId) => ({
    title: viewerLabel(viewerId, viewersStore.viewers),
    value: viewerId,
  })),
]);

const visibleEntries = computed(() =>
  activityStore.entries.filter(
    (entry) =>
      !hiddenSources.value.has(entry.source) &&
      (shownViewer.value === ALL_VIEWERS ||
        entry.viewer_id === undefined ||
        entry.viewer_id === shownViewer.value) &&
      matchesSearch(entry, search.value ?? ""),
  ),
);
const running = computed(() => {
  if (statusFilter.value === "errors") {
    return [];
  }
  return visibleEntries.value.filter((entry) => entry.status === "running");
});
const history = computed(() => {
  if (statusFilter.value === "running") {
    return [];
  }
  return visibleEntries.value
    .filter(
      (entry) =>
        entry.status !== "running" && (statusFilter.value === "all" || isFailure(entry.status)),
    )
    .toReversed();
});
const list = useTemplateRef<HTMLElement>("list");
const { atTop, newCount, onScroll, backToTop } = useActivityFollow(list, () => [
  ...running.value,
  ...history.value,
]);

watch(
  () => activityStore.running.length > 0,
  (isRunning) => {
    if (isRunning) {
      resume();
    } else {
      pause();
    }
  },
  { immediate: true },
);

// The errors are seen as long as the activity panel is open
watch(
  () => activityStore.unseen_errors,
  () => {
    activityStore.mark_errors_seen();
  },
  { immediate: true },
);

// A new set, for the computed values reading it to update
function toggled<Key>(keys: Set<Key>, key: Key): Set<Key> {
  const next = new Set(keys);
  if (next.has(key)) {
    next.delete(key);
  } else {
    next.add(key);
  }
  return next;
}

// Hiding the search field clears its query
watch(showSearch, (shown) => {
  if (!shown) {
    search.value = "";
  }
});

// Leaving the search folds an empty field back; a search in progress stays shown with its query
function onSearchFocusOut(event: FocusEvent): void {
  const next = event.relatedTarget;
  if (next instanceof Node && searchCapsule.value?.contains(next)) {
    return;
  }
  if (!search.value) {
    showSearch.value = false;
  }
}

function toggleSource(source: MicroserviceId): void {
  hiddenSources.value = toggled(hiddenSources.value, source);
}

function toggleExpanded(entryId: ActivityEntryId): void {
  expandedIds.value = toggled(expandedIds.value, entryId);
}

function clear(): void {
  activityStore.clear();
  expandedIds.value = new Set();
}

function close(): void {
  userInterfaceStore.setShowActivityPiP(false);
}
</script>

<template>
  <ResizablePiP
    storage-key="activity-pip"
    :escapeFunction="close"
    :default-width="680"
    :default-height="460"
    :min-width="520"
    :min-height="260"
  >
    <template #handle>
      <div
        class="pip-header d-flex align-center px-4"
        style="height: 40px; min-height: 40px; user-select: none"
      >
        <v-icon size="18" color="primary" class="mr-2">ph-pulse</v-icon>
        <span class="text-subtitle-2 font-weight-bold">Activity</span>
        <span v-if="activityStore.running.length > 0" class="activity-live ml-3">
          <span class="activity-live__dot" />{{ activityStore.running.length }} running
        </span>
        <v-spacer />
        <v-btn icon size="x-small" variant="text" data-testid="activityClearButton" @click="clear">
          <v-icon size="16">ph-trash</v-icon>
          <v-tooltip activator="parent" location="top">Clear</v-tooltip>
        </v-btn>
        <v-btn icon size="x-small" variant="text" data-testid="activityCloseButton" @click="close">
          <v-icon size="16">ph-x</v-icon>
          <v-tooltip activator="parent" location="top">Close</v-tooltip>
        </v-btn>
      </div>
    </template>

    <div class="activity d-flex flex-column fill-height overflow-hidden" data-testid="activity">
      <div class="activity-bar d-flex align-center ga-3 px-4 pb-3">
        <div class="d-flex align-center ga-1">
          <v-chip
            v-for="source in sources"
            :key="source"
            size="small"
            :variant="hiddenSources.has(source) ? 'outlined' : 'flat'"
            :color="hiddenSources.has(source) ? undefined : 'primary'"
            class="text-none"
            :data-testid="`activitySource-${source}`"
            @click="toggleSource(source)"
          >
            {{ source }}
          </v-chip>
        </div>
        <v-select
          v-if="viewerIds.length > 0"
          v-model="shownViewer"
          :items="viewerItems"
          prepend-inner-icon="ph-monitor"
          density="compact"
          variant="outlined"
          rounded="pill"
          hide-details
          class="activity-viewer"
          data-testid="activityViewerFilter"
        >
          <v-tooltip activator="parent" location="top">
            Requests to every viewer always stay shown
          </v-tooltip>
        </v-select>
        <v-select
          v-model="statusFilter"
          :items="STATUS_OPTIONS"
          prepend-inner-icon="ph-funnel-simple"
          density="compact"
          variant="outlined"
          rounded="pill"
          hide-details
          aria-label="Status filter"
          class="activity-status"
          data-testid="activityStatusFilter"
        />
        <div
          ref="searchCapsule"
          class="activity-search d-flex align-center rounded-pill overflow-hidden ms-auto"
          :class="{ 'activity-search--expanded': showSearch }"
          @focusout="onSearchFocusOut"
        >
          <ActionButton
            data-testid="activitySearchButton"
            :tooltip="showSearch ? 'Hide search' : 'Show search'"
            icon="ph-magnifying-glass"
            :icon-size="18"
            size="small"
            tooltipLocation="top"
            variant="text"
            @click="showSearch = !showSearch"
          />
          <v-expand-x-transition>
            <div v-if="showSearch" class="flex-grow-1 text-no-wrap overflow-hidden">
              <SearchBar
                v-model="search"
                placeholder="Filter…"
                variant="plain"
                density="compact"
                prepend-inner-icon=""
                clearable
                autofocus
                data-testid="activitySearch"
              />
            </div>
          </v-expand-x-transition>
        </div>
      </div>

      <div class="activity-list-wrapper flex-grow-1">
        <v-fade-transition>
          <v-btn
            v-if="!atTop"
            size="small"
            rounded="pill"
            color="primary"
            variant="flat"
            prepend-icon="ph-arrow-up"
            class="activity-back-to-top text-none"
            data-testid="activityBackToTop"
            @click="backToTop"
          >
            {{ newCount > 0 ? `${newCount} new` : "Back to top" }}
          </v-btn>
        </v-fade-transition>
        <div
          ref="list"
          class="activity-list fill-height overflow-y-auto"
          @scroll.passive="onScroll"
        >
          <template v-if="running.length > 0">
            <div class="activity-section">
              <v-icon size="12" class="mr-1">ph-circle-notch</v-icon>In progress
            </div>
            <ActivityRow
              v-for="entry in running"
              :key="entry.id"
              :entry="entry"
              :now="now.getTime()"
              :expanded="expandedIds.has(entry.id)"
              @toggle="toggleExpanded(entry.id)"
            />
          </template>

          <div v-if="history.length > 0" class="activity-section">
            <v-icon size="12" class="mr-1">ph-clock-counter-clockwise</v-icon>History
          </div>
          <ActivityRow
            v-for="entry in history"
            :key="entry.id"
            :entry="entry"
            :expanded="expandedIds.has(entry.id)"
            @toggle="toggleExpanded(entry.id)"
          />

          <div
            v-if="running.length === 0 && history.length === 0"
            class="d-flex flex-column align-center justify-center text-center fill-height px-6"
            data-testid="activityEmpty"
          >
            <v-icon size="32" class="mb-2 text-medium-emphasis">ph-pulse</v-icon>
            <div class="text-caption text-medium-emphasis">
              Requests to the back and the viewer show up here as they run.
            </div>
          </div>
        </div>
      </div>

      <div class="activity-foot d-flex align-center ga-4 px-4">
        <span> <b>{{ activityStore.entries.length }}</b> entries </span>
        <span>
          <b :class="{ 'text-error': activityStore.error_count > 0 }">{{
            activityStore.error_count
          }}</b>
          {{ activityStore.error_count === 1 ? "error" : "errors" }}
        </span>
        <v-spacer />
        <span>last {{ MAX_ENTRIES }} kept</span>
      </div>
    </div>
  </ResizablePiP>
</template>

<style scoped>
.activity {
  --activity-mono: ui-monospace, "JetBrains Mono", "Cascadia Mono", "DejaVu Sans Mono", monospace;
}

.pip-header {
  cursor: grab;
}

.pip-header:active {
  cursor: grabbing;
}

.activity-live {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 2px 9px;
  border-radius: 10px;
  font-size: 11px;
  font-weight: 600;
  background: rgba(var(--v-theme-accent), 0.16);
}

.activity-live__dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: rgb(var(--v-theme-accent));
  box-shadow: 0 0 0 3px rgba(var(--v-theme-accent), 0.25);
}

.activity-bar {
  border-bottom: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}

.activity-status {
  flex: 0 0 130px;
}

/* Grows over the free space of the bar once shown, so the bar always stays on one line */
.activity-search {
  flex: 0 1 auto;
  min-width: 0;
  height: 30px;
  border: 1px solid transparent;
  transition: all 0.3s ease;
}

.activity-search--expanded {
  flex: 1 1 180px;
  max-width: 220px;
  background-color: rgba(var(--v-theme-on-surface), 0.05);
  border-color: rgba(var(--v-theme-on-surface), 0.08);
}

.activity-search:hover:not(.activity-search--expanded) {
  background-color: rgba(var(--v-theme-on-surface), 0.05);
}

.activity-viewer {
  flex: 0 0 150px;
}

.activity-search :deep(.v-field),
.activity-status :deep(.v-field),
.activity-viewer :deep(.v-field) {
  font-size: 12px;
  --v-input-control-height: 30px;
}

.activity-search :deep(.v-field__input),
.activity-status :deep(.v-field__input),
.activity-viewer :deep(.v-field__input) {
  min-height: 30px;
  padding-top: 0;
  padding-bottom: 0;
}

.activity-section {
  display: flex;
  align-items: center;
  padding: 8px 16px 4px;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.8px;
  text-transform: uppercase;
  opacity: 0.6;
}

.activity-list-wrapper {
  position: relative;
  min-height: 0;
}

/* The rows keep their place by themselves (useActivityFollow): no native anchoring on top of it */
.activity-list {
  position: relative;
  overflow-anchor: none;
}

.activity-back-to-top {
  position: absolute;
  top: 8px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 1;
  box-shadow: 0 4px 12px rgba(var(--v-theme-on-surface), 0.2);
}

.activity-foot {
  height: 26px;
  min-height: 26px;
  font-size: 11px;
  opacity: 0.75;
  border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
</style>
