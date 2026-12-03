// Local imports
import type {
  AttributeColorMap,
  AttributeLocation,
  AttributeTimeValue,
} from "@ogw_front/types/attribute";
import type {
  AttributeItem,
  AttributeName,
  AttributeRangeMaximum,
  AttributeRangeMinimum,
} from "@geode/opengeodeweb-viewer/schema_types";
import type {
  AttributeKind,
  BackAttribute,
  MeshElement,
  ModelComponentTarget,
  TargetName,
} from "@vease/utils/controller/targets";
import type { AttributeBinding } from "@vease/utils/controller/attribute_setters";
import { ControllerError } from "@vease/utils/controller/errors";
import type { CssColor } from "@ogw_front/types/ui";
import type { DataId } from "@geode/opengeodeweb-microservice/schema_types";
import type { FailedData } from "@vease/utils/controller/for_each_data";
import type { ModelComponentId } from "@ogw_front/types/identifiers";
import type { ValidAttributeInput } from "@ogw_internal/stores/data_style/attribute_types";
import { getAttributeRange } from "@ogw_front/utils/attributes";
import { getPresetByName } from "@ogw_front/utils/colormap";
import { hexToRgba } from "@vease/utils/controller/color";
import { resolveItem } from "@vease/utils/controller/attribute_range";

const DEFAULT_COLORMAP = "batlow";

interface ColorByAttributeParams {
  id: DataId;
  target?: MeshElement | ModelComponentTarget;
  componentIds?: ModelComponentId[];
  attribute: AttributeName;
  location?: AttributeKind;
  item?: AttributeItem;
  colormap?: AttributeColorMap;
  minimum?: AttributeRangeMinimum;
  maximum?: AttributeRangeMaximum;
  timeStep?: AttributeTimeValue;
  noDataColor?: CssColor;
}

interface AttributeColoring {
  id: DataId;
  target: TargetName;
  location: AttributeLocation;
  attribute: AttributeName;
  item: AttributeItem;
  colormap: AttributeColorMap;
  minimum: AttributeRangeMinimum;
  maximum: AttributeRangeMaximum;
  timeStep?: AttributeTimeValue;
}

interface AttributeRouteParams {
  ids: DataId[];
  componentIds?: ModelComponentId[];
  name: AttributeName;
  item?: AttributeItem;
  colormap?: AttributeColorMap;
  minimum?: AttributeRangeMinimum;
  maximum?: AttributeRangeMaximum;
  timeStep?: AttributeTimeValue;
  noDataColor?: CssColor;
}

interface ColorByAttributeResult {
  ids: DataId[];
  attributes: AttributeColoring[];
  failed?: FailedData[];
}

function resolveColorMap(
  colormap: AttributeColorMap | undefined,
  binding: AttributeBinding,
): AttributeColorMap {
  const resolved = colormap ?? binding.currentColorMap() ?? DEFAULT_COLORMAP;
  if (getPresetByName(resolved) === undefined) {
    throw new ControllerError(`Unknown colormap "${resolved}"; read vease://colormaps`);
  }
  return resolved;
}

// The style input of an attribute: the requested range, or the range of the attribute
function attributeInput(
  request: ColorByAttributeParams,
  attribute: BackAttribute,
  colorMap: AttributeColorMap,
): ValidAttributeInput {
  const item = resolveItem(request.item, attribute);
  const range = getAttributeRange(attribute, item);
  const input: ValidAttributeInput = {
    name: attribute.attribute_name,
    item,
    minimum: request.minimum ?? range.min,
    maximum: request.maximum ?? range.max,
    colorMap,
  };
  if (request.noDataColor !== undefined) {
    input.no_data_color = hexToRgba(request.noDataColor);
  }
  return input;
}

export { attributeInput, resolveColorMap };
export type {
  AttributeColoring,
  AttributeRouteParams,
  ColorByAttributeParams,
  ColorByAttributeResult,
};
