// Third party imports
import { setOrientationMarkerVisibility } from "@ogw_front/composables/orientation_overlay";
import { useViewerStore } from "@ogw_front/stores/viewer";
import viewer_schemas from "@geode/opengeodeweb-viewer/opengeodeweb_viewer_typed_schemas.js";

// Local imports
import { getDataStyleStore, getHybridViewerStore } from "@vease/utils/external_stores";
import { ControllerError } from "@vease/utils/controller/errors";
import type { CssColor } from "@ogw_front/types/ui";
import type { ViewerId } from "@ogw_front/stores/viewers";
import type { ZScale } from "@ogw_front/types/geometry";
import { hexToRgba } from "@vease/utils/controller/color";

interface SceneSettings {
  zScaling?: ZScale;
  backgroundColor?: CssColor;
  axes?: boolean;
  grid?: boolean;
}

async function applyScene(
  params: SceneSettings,
  viewerId: ViewerId,
): Promise<Record<string, unknown>> {
  const settings = Object.fromEntries(
    Object.entries(params).filter(([, value]) => value !== undefined),
  );
  if (Object.keys(settings).length === 0) {
    throw new ControllerError("scene needs zScaling, backgroundColor, axes or grid");
  }
  const viewerStore = useViewerStore();
  const viewerSchemas = viewer_schemas.opengeodeweb_viewer.viewer;
  if (params.zScaling !== undefined) {
    await getHybridViewerStore(viewerId).setZScaling(params.zScaling);
  }
  if (params.backgroundColor !== undefined) {
    // Through the scene style: it adapts the text color, and the scene menu and the saved project follow
    await getDataStyleStore(viewerId).applySceneRemoteBackgroundColor({
      ...hexToRgba(params.backgroundColor),
      alpha: 1,
    });
  }
  if (params.axes !== undefined) {
    // The front overlay draws the orientation marker in Vease: it follows the viewer marker visibility
    await setOrientationMarkerVisibility(viewerId, params.axes, viewerStore.request);
  }
  if (params.grid !== undefined) {
    await viewerStore.request({
      schema: viewerSchemas.grid_scale,
      params: { viewer_id: viewerId, visibility: params.grid },
    });
  }
  return settings;
}

export type { SceneSettings };
export { applyScene };
