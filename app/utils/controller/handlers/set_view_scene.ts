// Third party imports
import { setOrientationMarkerVisibility } from "@ogw_front/composables/orientation_overlay";
import { useViewerStore } from "@ogw_front/stores/viewer";
import viewer_schemas from "@geode/opengeodeweb-viewer/opengeodeweb_viewer_typed_schemas.js";

// Local imports
import { ControllerError } from "@vease/utils/controller/errors";
import type { CssColor } from "@ogw_front/types/ui";
import type { ZScale } from "@ogw_front/types/geometry";
import { controllerSceneId } from "@vease/utils/controller/scene";
import { getHybridViewerStore } from "@vease/utils/external_stores";
import { hexToRgba } from "@vease/utils/controller/color";

interface SceneSettings {
  zScaling?: ZScale;
  backgroundColor?: CssColor;
  axes?: boolean;
  grid?: boolean;
}

async function applyScene(params: SceneSettings): Promise<Record<string, unknown>> {
  const settings = Object.fromEntries(
    Object.entries(params).filter(([, value]) => value !== undefined),
  );
  if (Object.keys(settings).length === 0) {
    throw new ControllerError("scene needs zScaling, backgroundColor, axes or grid");
  }
  const viewerStore = useViewerStore();
  const sceneId = controllerSceneId();
  const hybridViewerStore = getHybridViewerStore(sceneId);
  const viewerSchemas = viewer_schemas.opengeodeweb_viewer.viewer;
  if (params.zScaling !== undefined) {
    await hybridViewerStore.setZScaling(params.zScaling);
  }
  if (params.backgroundColor !== undefined) {
    const { red, green, blue } = hexToRgba(params.backgroundColor);
    const color = { red, green, blue };
    // The local renderer shows while the camera moves: it needs the same background as the remote image
    if (hybridViewerStore.genericRenderWindow.value === undefined) {
      await viewerStore.request({
        schema: viewerSchemas.set_background_color,
        params: { scene_id: sceneId, color },
      });
    } else {
      await hybridViewerStore.setBackgroundColor(color);
    }
  }
  if (params.axes !== undefined) {
    // The front overlay draws the orientation marker in Vease: it follows the viewer marker visibility
    await setOrientationMarkerVisibility(sceneId, params.axes, viewerStore.request);
  }
  if (params.grid !== undefined) {
    await viewerStore.request({
      schema: viewerSchemas.grid_scale,
      params: { scene_id: sceneId, visibility: params.grid },
    });
  }
  return settings;
}

export type { SceneSettings };
export { applyScene };
