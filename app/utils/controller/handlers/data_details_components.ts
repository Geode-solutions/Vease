// Third party imports
import type { GeodeIdentified, ModelComponentId, ModelId } from "@ogw_front/types/identifiers";
import type { ModelComponentName, ModelComponentType } from "@ogw_front/types/model";
import type { ColoringType } from "@ogw_front/types/attribute";
import type { CssColor } from "@ogw_front/types/ui";
import type { ViewerId } from "@ogw_front/stores/viewers";
import { useDataStore } from "@ogw_front/stores/data";

// Local imports
import { isColorRGBA, rgbaToHex } from "@vease/utils/controller/color";
import { getDataStyleStore } from "@vease/utils/external_stores";

// What a script needs to check its own changes; the store keeps more (attribute configs)
interface ComponentStyleSummary {
  visibility?: boolean;
  coloring?: ColoringType;
  color?: CssColor;
}

// A mesh component (corner, line, surface, block) carries its style,
// A collection component the geode ids of the components it holds
interface ComponentSummary extends GeodeIdentified {
  name: ModelComponentName;
  type: ModelComponentType;
  style?: ComponentStyleSummary;
  items?: ModelComponentId[];
}

// Visibility, color and coloring are kept per component, in each viewer.
// The style of the model only holds the defaults of each component type.
function componentStyle(
  modelId: ModelId,
  componentId: ModelComponentId,
  viewerId: ViewerId,
): ComponentStyleSummary {
  const { visibility, coloring } = getDataStyleStore(viewerId).getComponentStyle(
    modelId,
    componentId,
  );
  const summary: ComponentStyleSummary = {};
  if (typeof visibility === "boolean") {
    summary.visibility = visibility;
  }
  if (typeof coloring === "object" && coloring !== null) {
    if ("active" in coloring && typeof coloring.active === "string") {
      summary.coloring = coloring.active;
    }
    if ("constant" in coloring && isColorRGBA(coloring.constant)) {
      summary.color = rgbaToHex(coloring.constant);
    }
  }
  return summary;
}

async function describeCollectionComponents(modelId: ModelId): Promise<ComponentSummary[]> {
  const byType = await useDataStore().fetchAllCollectionComponents(modelId);
  return Object.values(byType)
    .flat()
    .map(({ geode_id, title, category, children }) => ({
      geode_id,
      name: title,
      type: category,
      items: children.map((child) => child.geode_id),
    }));
}

export { componentStyle, describeCollectionComponents };
export type { ComponentSummary };
