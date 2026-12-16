// Third party imports
import { MAX_VIEWERS, type ViewerMode } from "@ogw_internal/stores/viewers/types";
import { type ViewerId, useViewersStore } from "@ogw_front/stores/viewers";
import { isDirectlyLinked } from "@ogw_internal/stores/viewers/links";
import { promiseTimeout } from "@vueuse/core";

// Local imports
import { checkViewer, targetViewer } from "@vease/utils/controller/target_viewers";
import { ControllerError } from "@vease/utils/controller/errors";
import { getHybridViewerStore } from "@vease/utils/external_stores";

interface ViewersList {
  viewers: { id: ViewerId; name: string }[];
  links: ViewerId[][];
  maxViewers: number;
}

interface CreateViewerParams {
  sourceId?: ViewerId;
  synced?: boolean;
}

interface CloseViewerParams {
  viewerId: ViewerId;
}

interface SetViewerCountParams {
  count: 1 | 2 | 3 | 4;
}

interface SyncViewersParams {
  synced: boolean;
  viewerIds?: [ViewerId, ViewerId];
}

function describeViewers(): ViewersList {
  const { viewers, links } = useViewersStore();
  return {
    viewers: viewers.map(({ id, name }) => ({ id, name })),
    links: links.map((link) => link.viewerIds),
    maxViewers: MAX_VIEWERS,
  };
}

// The store refuses what the UI would not offer: the script gets the same message
async function rethrowStoreError<Result>(action: Promise<Result>): Promise<Result> {
  try {
    return await action;
  } catch (error) {
    if (error instanceof ControllerError) {
      throw error;
    }
    if (error instanceof Error) {
      throw new ControllerError(error.message);
    }
    throw error;
  }
}

const SHOW_TIMEOUT_MS = 10_000;
const SHOW_POLL_MS = 50;

// A new viewer gets its render window once its 3D view is mounted, shortly after the store created it
async function isShownInTime(viewerId: ViewerId): Promise<boolean> {
  const store = getHybridViewerStore(viewerId);
  const deadline = Date.now() + SHOW_TIMEOUT_MS;
  while (store.genericRenderWindow.value === undefined) {
    if (Date.now() >= deadline) {
      return false;
    }
    // oxlint-disable-next-line no-await-in-loop -- polling the mount of the 3D view
    await promiseTimeout(SHOW_POLL_MS);
  }
  return true;
}

// The new viewers that do not show are closed again: the script may retry without adding more of them
async function waitViewersShown(viewerIds: ViewerId[]): Promise<void> {
  const shown = await Promise.all(
    viewerIds.map(async (viewerId) => {
      const isShown = await isShownInTime(viewerId);
      return isShown;
    }),
  );
  const hiddenIds = viewerIds.filter((_viewerId, index) => shown[index] !== true);
  if (hiddenIds.length === 0) {
    return;
  }
  const store = useViewersStore();
  await rethrowStoreError(
    Promise.all(
      hiddenIds.map(async (viewerId) => {
        await store.closeViewer(viewerId);
      }),
    ),
  );
  throw new ControllerError("The new viewers did not show within 10 s: open the 3D view first");
}

// oxlint-disable-next-line typescript/require-await -- every handler is async
async function listViewers(): Promise<ViewersList> {
  return describeViewers();
}

async function createViewer(params: unknown): Promise<ViewersList & { id: ViewerId }> {
  // oxlint-disable-next-line no-unsafe-type-assertion -- params are validated by the route schema
  const { sourceId, synced } = (params ?? {}) as CreateViewerParams;
  const source = targetViewer(sourceId);
  const mode: ViewerMode = synced === true ? "duplicate_linked" : "duplicate";
  const id = await rethrowStoreError(useViewersStore().createViewer(mode, source));
  await waitViewersShown([id]);
  return { id, ...describeViewers() };
}

async function closeViewer(params: unknown): Promise<ViewersList> {
  // oxlint-disable-next-line no-unsafe-type-assertion -- params are validated by the route schema
  const { viewerId } = params as CloseViewerParams;
  checkViewer(viewerId);
  await rethrowStoreError(useViewersStore().closeViewer(viewerId));
  return describeViewers();
}

async function setViewerCount(params: unknown): Promise<ViewersList> {
  // oxlint-disable-next-line no-unsafe-type-assertion -- params are validated by the route schema
  const { count } = params as SetViewerCountParams;
  const store = useViewersStore();
  const known = new Set(store.viewers.map(({ id }) => id));
  await rethrowStoreError(store.setViewerCount(count));
  const newIds = store.viewers.map(({ id }) => id).filter((id) => !known.has(id));
  await waitViewersShown(newIds);
  return describeViewers();
}

async function syncViewers(params: unknown): Promise<ViewersList> {
  // oxlint-disable-next-line no-unsafe-type-assertion -- params are validated by the route schema
  const { synced, viewerIds } = params as SyncViewersParams;
  const store = useViewersStore();
  if (viewerIds === undefined) {
    await rethrowStoreError(store.syncEveryCamera(synced));
    return describeViewers();
  }
  const [viewerId, otherId] = viewerIds;
  checkViewer(viewerId);
  checkViewer(otherId);
  // The store only toggles: the pair is left alone when it already is as asked
  if (isDirectlyLinked(store.links, viewerId, otherId) !== synced) {
    await rethrowStoreError(store.toggleSync(viewerId, otherId));
  }
  return describeViewers();
}

export { closeViewer, createViewer, listViewers, setViewerCount, syncViewers };
export type { ViewersList };
