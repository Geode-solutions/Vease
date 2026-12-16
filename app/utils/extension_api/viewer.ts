import type { Bounds } from "@ogw_front/types/geometry";
import type { ExtensionAPI } from "./contract";
import { useHybridViewerStore } from "@ogw_front/stores/hybrid_viewer";

// The bounds of an actor without geometry are beyond it
const BOUND_LIMIT = 1e9;

function visibleBounds(): Bounds[] {
  const found: Bounds[] = [];
  for (const { actor } of Object.values(useHybridViewerStore().hybridDb)) {
    const bounds = actor.getBounds();
    if (actor.getVisibility() && bounds.every((bound) => Math.abs(bound) < BOUND_LIMIT)) {
      found.push([...bounds]);
    }
  }
  return found;
}

function createViewer(): ExtensionAPI["viewer"] {
  return {
    focus: (dataId): void => {
      void useHybridViewerStore().focusCameraOnObject(dataId);
    },
    bounds: (dataId): Bounds | undefined => {
      const bounds = useHybridViewerStore().hybridDb[dataId]?.actor.getBounds();
      if (bounds === undefined || bounds.some((bound) => Number.isNaN(bound))) {
        return undefined;
      }
      return [...bounds];
    },
    visibleBounds,
    render: async (): Promise<void> => {
      await useHybridViewerStore().remoteRender();
    },
  };
}

export { createViewer };
