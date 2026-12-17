// Local imports
import type { AttributeColorMap } from "@ogw_front/types/attribute";
import type { BackAttribute } from "@vease/utils/controller/targets";
import type { ColorByAttributeParams } from "@vease/utils/controller/handlers/style/attribute_coloring";
import type { ValidAttributeInput } from "@ogw_internal/stores/data_style/remote/attribute_types";
import { getAttributeRange } from "@ogw_front/utils/attributes";
import { hexToRgba } from "@vease/utils/controller/color";
import { resolveItem } from "@vease/utils/controller/attribute_range";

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

export { attributeInput };
