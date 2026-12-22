// Third party imports
import type {
  AttributeName,
  AttributeRangeMaximum,
  AttributeRangeMinimum,
} from "@geode/opengeodeweb-viewer/schema_types";
import type { AttributeTimeValue } from "@ogw_front/types/attribute";
import type { Count } from "@ogw_front/types/ui";
import { getAttributeRange } from "@ogw_front/utils/attributes";

// Local imports
import type { AttributeKind, BackAttribute, TargetName } from "@vease/utils/controller/targets";
import type { SourceAttributes } from "@vease/utils/controller/attributes";

// An attribute of a data, as data-details describes it
interface AttributeSummary {
  target: TargetName;
  location: AttributeKind;
  name: AttributeName;
  nbItems: Count;
  min: AttributeRangeMinimum;
  max: AttributeRangeMaximum;
  timeSteps?: AttributeTimeValue[];
}

function summarizeAttribute(
  target: TargetName,
  location: AttributeKind,
  attribute: BackAttribute,
): AttributeSummary {
  const { min, max } = getAttributeRange(attribute, 0);
  const { attribute_name: name, nb_items: nbItems, time_steps: timeSteps } = attribute;
  const summary: AttributeSummary = { target, location, name, nbItems, min, max };
  if (timeSteps !== undefined && timeSteps.length > 0) {
    summary.timeSteps = timeSteps;
  }
  return summary;
}

function summarizeSources(sourceAttributes: SourceAttributes[]): AttributeSummary[] {
  return sourceAttributes.flatMap(({ source, attributes }) =>
    attributes.map((attribute) => summarizeAttribute(source.target, source.kind, attribute)),
  );
}

export type { AttributeSummary };
export { summarizeSources };
