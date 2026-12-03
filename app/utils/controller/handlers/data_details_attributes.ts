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
  nb_items: Count;
  min: AttributeRangeMinimum;
  max: AttributeRangeMaximum;
  time_steps?: AttributeTimeValue[];
}

function summarizeAttribute(
  target: TargetName,
  location: AttributeKind,
  attribute: BackAttribute,
): AttributeSummary {
  const { min, max } = getAttributeRange(attribute, 0);
  const { attribute_name: name, nb_items, time_steps } = attribute;
  const summary: AttributeSummary = { target, location, name, nb_items, min, max };
  if (time_steps !== undefined && time_steps.length > 0) {
    summary.time_steps = time_steps;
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
