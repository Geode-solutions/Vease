import { getHybridViewerStore } from "@vease/utils/external_stores";
import { useViewersStore } from "@ogw_front/stores/viewers";

// An import adds its data to every viewer: each one is rendered once it is done
async function renderAllViewers(): Promise<void> {
  await Promise.all(
    useViewersStore().viewers.map(async ({ id }) => {
      await getHybridViewerStore(id).remoteRender();
    }),
  );
}

export { renderAllViewers };
