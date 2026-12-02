<script setup lang="ts">
import { useDraggable, useWindowSize } from "@vueuse/core";
import type { BrowserStorageKey } from "@ogw_front/composables/user_setting";
import type { Coordinate } from "@ogw_front/types/geometry";
import type { Pixels } from "@ogw_front/types/ui";
import { usePipGeometry } from "@vease/composables/pip_geometry";

const RATIO = 0.9;

const edgeSize = 6;
const margin = 16;

const DEFAULT_Z_INDEX = 1500;

interface Props {
  defaultWidth: Pixels;
  defaultHeight: Pixels;
  minWidth: Pixels;
  minHeight: Pixels;
  storageKey: BrowserStorageKey;
  zIndex?: number;
  escapeFunction: () => void;
}
const {
  defaultWidth,
  defaultHeight,
  minWidth,
  minHeight,
  storageKey,
  zIndex = DEFAULT_Z_INDEX,
  escapeFunction,
} = defineProps<Props>();

const { width: winWidth, height: winHeight } = useWindowSize();

const maxWidth = computed(() => Math.floor(winWidth.value * RATIO));
const maxHeight = computed(() => Math.floor(winHeight.value * RATIO));

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

// Kept across launches: a window saved on a larger screen comes back inside this one
const { position: savedPosition, size: savedSize } = usePipGeometry(storageKey);

// A saved size fits this window; the default one is kept as given until a first resize
function initialSize(
  saved: Pixels | undefined,
  fallback: Pixels,
  min: Pixels,
  max: Pixels,
): Pixels {
  if (saved === undefined) {
    return fallback;
  }
  return clamp(saved, min, max);
}

const pipWidth = ref(initialSize(savedSize.value.width, defaultWidth, minWidth, maxWidth.value));
const pipHeight = ref(
  initialSize(savedSize.value.height, defaultHeight, minHeight, maxHeight.value),
);

function initialCoordinate(
  saved: Coordinate | undefined,
  windowSize: Pixels,
  pipSize: Pixels,
): Coordinate {
  const farthest = Math.max(0, windowSize - pipSize);
  if (saved === undefined) {
    return Math.max(0, windowSize - pipSize - margin);
  }
  return clamp(saved, 0, farthest);
}

const initialX = initialCoordinate(savedPosition.value.x, winWidth.value, pipWidth.value);
const initialY = initialCoordinate(savedPosition.value.y, winHeight.value, pipHeight.value);

const pipRef = useTemplateRef("pipRef");
const dragHandle = useTemplateRef("dragHandle");

const { x, y } = useDraggable(pipRef, {
  handle: dragHandle,
  initialValue: { x: initialX, y: initialY },
  onMove({ x: newX, y: newY }) {
    savedPosition.value = { x: newX, y: newY };
  },
});

const isResizing = ref(false);
let resizeEdge = "";
let resizeStartPointerX = 0;
let resizeStartPointerY = 0;
let resizeStartWidth = 0;
let resizeStartHeight = 0;
let resizeStartX = 0;
let resizeStartY = 0;

function onResizeMove(event): void {
  const deltaX = event.clientX - resizeStartPointerX;
  const deltaY = event.clientY - resizeStartPointerY;

  if (resizeEdge.includes("right")) {
    pipWidth.value = clamp(resizeStartWidth + deltaX, minWidth, maxWidth.value);
  }
  if (resizeEdge.includes("bottom")) {
    pipHeight.value = clamp(resizeStartHeight + deltaY, minHeight, maxHeight.value);
  }
  if (resizeEdge.includes("left")) {
    const newWidth = clamp(resizeStartWidth - deltaX, minWidth, maxWidth.value);
    const widthDelta = resizeStartWidth - newWidth;
    x.value = resizeStartX + widthDelta;
    pipWidth.value = newWidth;
  }
  if (resizeEdge.includes("top")) {
    const newHeight = clamp(resizeStartHeight - deltaY, minHeight, maxHeight.value);
    const heightDelta = resizeStartHeight - newHeight;
    y.value = resizeStartY + heightDelta;
    pipHeight.value = newHeight;
  }
}

function onResizeEnd(): void {
  isResizing.value = false;
  savedSize.value = { width: pipWidth.value, height: pipHeight.value };
  savedPosition.value = { x: x.value, y: y.value };
  document.removeEventListener("pointermove", onResizeMove);
  document.removeEventListener("pointerup", onResizeEnd);
}

function startResize(event, edge): void {
  event.preventDefault();
  event.stopPropagation();
  isResizing.value = true;
  resizeEdge = edge;
  resizeStartPointerX = event.clientX;
  resizeStartPointerY = event.clientY;
  resizeStartWidth = pipWidth.value;
  resizeStartHeight = pipHeight.value;
  resizeStartX = x.value;
  resizeStartY = y.value;
  document.addEventListener("pointermove", onResizeMove);
  document.addEventListener("pointerup", onResizeEnd);
}
</script>

<template>
  <Teleport to="body">
    <div
      ref="pipRef"
      :style="{
        position: 'fixed',
        left: `${x}px`,
        top: `${y}px`,
        width: `${pipWidth}px`,
        height: `${pipHeight}px`,
        zIndex: zIndex,
        transition: isResizing ? 'none' : 'filter 0.2s ease',
        userSelect: isResizing ? 'none' : undefined,
      }"
      class="resizable-pip"
    >
      <!-- Edge resize zones -->
      <div
        class="position-absolute"
        :style="{
          top: 0,
          left: 0,
          right: 0,
          height: `${edgeSize}px`,
          zIndex: 11,
          touchAction: 'none',
          cursor: 'ns-resize',
        }"
        @pointerdown="startResize($event, 'top')"
      />
      <div
        class="position-absolute"
        :style="{
          bottom: 0,
          left: 0,
          right: 0,
          height: `${edgeSize}px`,
          zIndex: 11,
          touchAction: 'none',
          cursor: 'ns-resize',
        }"
        @pointerdown="startResize($event, 'bottom')"
      />
      <div
        class="position-absolute"
        :style="{
          top: 0,
          bottom: 0,
          left: 0,
          width: `${edgeSize}px`,
          zIndex: 11,
          touchAction: 'none',
          cursor: 'ew-resize',
        }"
        @pointerdown="startResize($event, 'left')"
      />
      <div
        class="position-absolute"
        :style="{
          top: 0,
          bottom: 0,
          right: 0,
          width: `${edgeSize}px`,
          zIndex: 11,
          touchAction: 'none',
          cursor: 'ew-resize',
        }"
        @pointerdown="startResize($event, 'right')"
      />

      <!-- Corner resize zones -->
      <div
        class="position-absolute"
        :style="{
          top: 0,
          left: 0,
          width: '12px',
          height: '12px',
          zIndex: 12,
          touchAction: 'none',
          cursor: 'nwse-resize',
        }"
        @pointerdown="startResize($event, 'top-left')"
      />
      <div
        class="position-absolute"
        :style="{
          top: 0,
          right: 0,
          width: '12px',
          height: '12px',
          zIndex: 12,
          touchAction: 'none',
          cursor: 'nesw-resize',
        }"
        @pointerdown="startResize($event, 'top-right')"
      />
      <div
        class="position-absolute"
        :style="{
          bottom: 0,
          left: 0,
          width: '12px',
          height: '12px',
          zIndex: 12,
          touchAction: 'none',
          cursor: 'nesw-resize',
        }"
        @pointerdown="startResize($event, 'bottom-left')"
      />
      <div
        class="position-absolute"
        :style="{
          bottom: 0,
          right: 0,
          width: '12px',
          height: '12px',
          zIndex: 12,
          touchAction: 'none',
          cursor: 'nwse-resize',
        }"
        @pointerdown="startResize($event, 'bottom-right')"
      />

      <GlassCard
        variant="panel"
        padding="pa-0"
        class="resizable-pip-container fill-height overflow-hidden"
        rounded="xl"
        :escapeFunction="escapeFunction"
      >
        <div ref="dragHandle" class="resizable-pip-handle">
          <slot name="handle" />
        </div>
        <div class="resizable-pip-content overflow-hidden">
          <slot />
        </div>
      </GlassCard>
    </div>
  </Teleport>
</template>

<style scoped>
.resizable-pip {
  filter: drop-shadow(0 8px 24px rgba(var(--v-theme-on-surface), 0.18));
}

.resizable-pip-handle {
  cursor: grab;
}

.resizable-pip-handle:active {
  cursor: grabbing;
}

.resizable-pip-container {
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.resizable-pip-content {
  flex-grow: 1;
  min-height: 0;
  overflow: hidden;
  display: flex;
  flex-direction: column;
}
</style>
