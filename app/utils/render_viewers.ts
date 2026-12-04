import type { ViewerId } from "@ogw_front/stores/viewers";
import { getHybridViewerStore } from "@vease/utils/external_stores";

// An import adds its data to every viewer: callers render each one with inEveryViewer once it is done
async function renderViewer(viewerId: ViewerId): Promise<void> {
  await getHybridViewerStore(viewerId).remoteRender();
}

export { renderViewer };
