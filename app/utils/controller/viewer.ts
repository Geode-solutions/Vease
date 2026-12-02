import { type ViewerId, useViewersStore } from "@ogw_front/stores/viewers";

// A controller request names no viewer: it acts on the viewer last used. A command reads it once, at its start, and passes the id on
function controllerViewerId(): ViewerId {
  return useViewersStore().lastUsedViewerId;
}

export { controllerViewerId };
