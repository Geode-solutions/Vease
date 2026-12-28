<script setup lang="ts">
import type { Count, IconName, Index, Pixels, TestId, Title } from "@ogw_front/types/ui";
import type { FeatureId } from "@ogw_front/types/features";
import FeatureTooltip from "@ogw_front/components/FeatureTooltip.vue";
import InfoTooltip from "@ogw_front/components/InfoTooltip.vue";
import type { Route } from "@ogw_front/types/server";
import { useActivityStore } from "@ogw_front/stores/activity";
import { useAuth } from "@vease/composables/auth";
import { useUserInterfaceStore } from "@vease/stores/user_interface";

interface SidebarPage {
  title: Title;
  icon: IconName;
  testId: TestId;
  feature?: FeatureId;
  badge?: () => Count;
  isActive?: () => boolean;
  // Its button opens a panel, and closes it
  isToggle?: boolean;
  click: () => unknown;
}

const RAIL_WIDTH: Pixels = 80;
const BUTTON_SIZE: Pixels = 48;
// From the centered button to the edge of the window
const BAR_LEFT = `${(BUTTON_SIZE - RAIL_WIDTH) / 2}px`;

const { isUserAuthenticated } = useAuth();
const userInterfaceStore = useUserInterfaceStore();
const activityStore = useActivityStore();
const route = useRoute();

function isRoute(path: Route): () => boolean {
  return (): boolean => route.path === path;
}

const drawer = ref(true);

const topPages = ref<SidebarPage[]>([
  {
    title: "Viewer",
    icon: "ph-planet",
    testId: "viewerNavButton",
    isActive: isRoute("/"),
    click: (): unknown => navigateTo("/"),
  },
  {
    title: "Data Manager",
    icon: "ph-database",
    testId: "dataManagerNavButton",
    feature: "sideBar.dataManager",
    isActive: isRoute("/data_manager"),
    click: (): unknown => navigateTo("/data_manager"),
  },
  {
    title: "Extensions",
    icon: "ph-puzzle-piece",
    testId: "extensionsNavButton",
    feature: "sideBar.extensions",
    isActive: isRoute("/extensions"),
    click: (): unknown => navigateTo("/extensions"),
  },
]);

const bottomPages = computed(() => {
  const pages: SidebarPage[] = [
    {
      title: "Chat",
      icon: "ph-chat",
      testId: "chatNavButton",
      feature: "sideBar.chat",
      isActive: (): boolean => userInterfaceStore.showChatPiP,
      isToggle: true,
      click: (): unknown => userInterfaceStore.setShowChatPiP(!userInterfaceStore.showChatPiP),
    },
    {
      title: "Activity",
      icon: "ph-pulse",
      testId: "activityNavButton",
      feature: "sideBar.activity",
      badge: (): number => activityStore.unseen_errors,
      isActive: (): boolean => userInterfaceStore.showActivityPiP,
      isToggle: true,
      click: (): unknown =>
        userInterfaceStore.setShowActivityPiP(!userInterfaceStore.showActivityPiP),
    },

    {
      title: isUserAuthenticated.value ? "Account" : "Login",
      icon: isUserAuthenticated.value ? "ph-user" : "ph-key",
      testId: "accountNavButton",
      isActive: isRoute("/account"),
      click: (): unknown => navigateTo("/account"),
    },

    {
      title: "Infos",
      icon: "ph-info",
      testId: "infosNavButton",
      isActive: isRoute("/infos"),
      click: (): unknown => navigateTo("/infos"),
    },
  ];

  return pages;
});

let draggedItem: SidebarPage | undefined = undefined;

function startDrag(event: DragEvent, item: SidebarPage): void {
  draggedItem = item;
  event.dataTransfer?.setData("text/plain", "sidebar-icon");
}

function onDrop(event: DragEvent, dropIndex: Index): void {
  if (!draggedItem) {
    return;
  }
  const dragIndex = topPages.value.indexOf(draggedItem);
  if (dragIndex === dropIndex) {
    return;
  }

  topPages.value.splice(dragIndex, 1);
  topPages.value.splice(dropIndex, 0, draggedItem);
  draggedItem = undefined;
}
</script>

<template>
  <v-navigation-drawer
    v-model="drawer"
    :width="RAIL_WIDTH"
    color="transparent"
    class="border-0 pb-2 pt-0"
    elevation="0"
    floating
    permanent
  >
    <div
      class="d-flex flex-column align-center pt-0 pb-4 fill-height"
      style="width: 100%"
      @mousedown.stop
    >
      <div v-for="(item, index) in topPages" :key="item.testId" class="mb-2 rail-item">
        <span v-if="item.isActive?.()" class="rail-item__bar" aria-hidden="true" />
        <v-btn
          icon
          :color="item.isActive?.() ? 'primary' : undefined"
          :variant="item.isActive?.() ? 'tonal' : 'text'"
          :data-testid="item.testId"
          @click="item.click"
          class="icon-style"
          :width="BUTTON_SIZE"
          :height="BUTTON_SIZE"
          draggable="false"
          @dragstart="startDrag($event, item)"
          @drop="onDrop($event, index)"
          @dragover.prevent
        >
          <v-icon :icon="item.icon" size="24" />
          <FeatureTooltip v-if="item.feature" :feature="item.feature" location="right" />
          <InfoTooltip v-else :text="item.title" location="right" />
        </v-btn>
      </div>

      <v-spacer />

      <div v-for="item in bottomPages" :key="item.testId" class="mb-2 rail-item">
        <span v-if="item.isActive?.()" class="rail-item__bar" aria-hidden="true" />
        <!-- On the button, not the icon: the count sits on the edge of the circle -->
        <v-badge
          :model-value="(item.badge?.() ?? 0) > 0"
          :content="item.badge?.()"
          color="error"
          max="99"
          offset-x="6"
          :data-testid="`${item.testId}Badge`"
        >
          <v-btn
            icon
            :color="item.isActive?.() ? 'primary' : undefined"
            :variant="item.isActive?.() ? 'tonal' : 'text'"
            :data-testid="item.testId"
            :aria-pressed="item.isToggle ? item.isActive?.() : undefined"
            @click="item.click"
            class="icon-style"
            :width="BUTTON_SIZE"
            :height="BUTTON_SIZE"
            draggable="false"
          >
            <v-icon :icon="item.icon" size="24" />
            <FeatureTooltip v-if="item.feature" :feature="item.feature" location="right" />
            <InfoTooltip v-else :text="item.title" location="right" />
          </v-btn>
        </v-badge>
      </div>
    </div>
  </v-navigation-drawer>
</template>

<style scoped>
.rail-item {
  position: relative;
}

/* The active page. Not a dot: a dot marks the new data in the objects tree */
.rail-item__bar {
  position: absolute;
  top: 50%;
  left: v-bind(BAR_LEFT);
  width: 4px;
  height: 28px;
  border-radius: 0 4px 4px 0;
  background: rgb(var(--v-theme-accent));
  transform: translateY(-50%);
}

.icon-style {
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
}

.icon-style:hover {
  background: rgba(var(--v-theme-primary), 0.12) !important;
}

:deep(.v-navigation-drawer__content) {
  overflow: visible !important;
}
</style>
