// Third party imports
import { type ViewerId, useViewersStore } from "@ogw_front/stores/viewers";
import { requireFirstViewerId, viewerIds } from "@ogw_front/utils/every_viewer";

// Local imports
import { ControllerError } from "@vease/utils/controller/errors";

// A viewer-scoped command may name its viewer; the params of its action never carry it
// oxlint-disable-next-line no-unnecessary-type-parameters -- the caller states the params of its action
function splitViewer<Params>(params: unknown): { viewerId: ViewerId | undefined; params: Params } {
  // oxlint-disable-next-line no-unsafe-type-assertion -- params are validated by the route schema
  const { viewerId, ...rest } = (params ?? {}) as { viewerId?: ViewerId };
  // oxlint-disable-next-line no-unsafe-type-assertion -- the rest of the params are the ones of the action
  return { viewerId, params: rest as Params };
}

function checkViewer(viewerId: ViewerId): void {
  const open = viewerIds();
  if (!open.includes(viewerId)) {
    throw new ControllerError(`Unknown viewer "${viewerId}"; open viewers: ${open.join(", ")}`);
  }
}

// The command runs in the named viewer, else in the first open one
function targetViewer(viewerId: ViewerId | undefined): ViewerId {
  if (viewerId === undefined) {
    return requireFirstViewerId();
  }
  checkViewer(viewerId);
  return viewerId;
}

// Camera moves are applied to the vtk camera directly: linked viewers follow only when told
async function propagateCamera(viewerId: ViewerId): Promise<void> {
  await useViewersStore().propagateCamera(viewerId);
}

export { checkViewer, propagateCamera, splitViewer, targetViewer };
