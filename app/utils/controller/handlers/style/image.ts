// Local imports
import { checkImage, styleCommand } from "@vease/utils/controller/handlers/style/common";
import type { ControllerHandler } from "@vease/utils/controller/index";
import type { Opacity } from "@geode/opengeodeweb-viewer/schema_types";
import { setDataVisibility } from "@vease/utils/data_actions";

// An image shows its own colors: only its visibility and its opacity are styled
const IMAGE_STYLE_COMMANDS: Record<string, ControllerHandler> = {
  // The image visibility also shows or hides it in the data tree of the viewer
  "style/image/visibility": styleCommand(
    async (_store, item, { visibility }: { visibility: boolean }, viewerId) => {
      checkImage(item);
      await setDataVisibility(item.data_id, visibility, [viewerId]);
    },
  ),
  "style/image/opacity": styleCommand(async (store, item, { opacity }: { opacity: Opacity }) => {
    checkImage(item);
    await store.setImageRemoteOpacity(item.data_id, opacity);
  }),
};

export { IMAGE_STYLE_COMMANDS };
