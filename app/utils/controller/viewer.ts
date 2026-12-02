import { type ViewerId, useViewersStore } from "@ogw_front/stores/viewers";
import { INITIAL_VIEWER_ID } from "@ogw_internal/stores/viewers/types";

// A controller request names no viewer: every viewer shows the same data, so a command acts on the first one
function firstViewerId(): ViewerId {
  return useViewersStore().viewers[0]?.id ?? INITIAL_VIEWER_ID;
}

export { firstViewerId };
