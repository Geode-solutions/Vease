// Local imports
import type { AttributeKind } from "@vease/utils/controller/targets";

// A request without a location matches every kind of attribute
function matchesLocation(
  location: AttributeKind | AttributeKind[] | undefined,
  kind: AttributeKind,
): boolean {
  if (location === undefined) {
    return true;
  }
  if (Array.isArray(location)) {
    return location.includes(kind);
  }
  return location === kind;
}

export { matchesLocation };
