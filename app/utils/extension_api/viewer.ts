import { firstViewerId, viewerIds } from "@ogw_front/utils/every_viewer";
import type { Bounds } from "@ogw_front/types/geometry";
import type { DataId } from "@geode/opengeodeweb-microservice/schema_types";
import type { ExtensionAPI } from "./contract";
import { renderEveryViewer } from "@ogw_front/utils/render_every_viewer";
import { useHybridViewerStore } from "@ogw_front/stores/hybrid_viewer";

type HybridDb = ReturnType<typeof useHybridViewerStore>["hybridDb"];

// The bounds of an actor without geometry are beyond it
const BOUND_LIMIT = 1e9;

// Every viewer shows the same data: the first one answers for all. Nothing is drawn while no viewer is open
function drawnData(): HybridDb {
  const viewerId = firstViewerId();
  return viewerId === undefined ? {} : useHybridViewerStore(viewerId).hybridDb;
}

function dataBounds(dataId: DataId): Bounds | undefined {
  const bounds = drawnData()[dataId]?.actor.getBounds();
  if (bounds === undefined || bounds.some((bound) => Number.isNaN(bound))) {
    return undefined;
  }
  return [...bounds];
}

function visibleBounds(): Bounds[] {
  const found: Bounds[] = [];
  for (const { actor } of Object.values(drawnData())) {
    const bounds = actor.getBounds();
    if (actor.getVisibility() && bounds.every((bound) => Math.abs(bound) < BOUND_LIMIT)) {
      found.push([...bounds]);
    }
  }
  return found;
}

// An extension does not know about the viewers: what it asks is done in each of them
function createViewer(): ExtensionAPI["viewer"] {
  return {
    focus: (dataId): void => {
      for (const viewerId of viewerIds()) {
        void useHybridViewerStore(viewerId).focusCameraOnObject(dataId);
      }
    },
    bounds: dataBounds,
    visibleBounds,
    render: renderEveryViewer,
  };
}

export { createViewer };
