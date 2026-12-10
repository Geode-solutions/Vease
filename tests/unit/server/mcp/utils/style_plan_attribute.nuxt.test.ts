// Third party imports
import {
  IMAGE_ID,
  MODEL,
  MODEL_ID,
  SOLID,
  imageDetails,
  surfaceDetails,
} from "@vease_tests/unit/server/mcp/utils/style_fixtures";
import { routeCall } from "@vease_tests/utils/mcp_style_harness";

// Local imports
import {
  type StyleDetails,
  StylePlanError,
  type StyleRequest,
} from "@vease_server/mcp/utils/style_plan_common";
import { describe, expect, test, vi } from "vitest";
import { attributeCall } from "@vease_server/mcp/utils/style_plan_attribute";

vi.setConfig({ testTimeout: 10_000 });

const RANGE_MAXIMUM = 100;
const TIME_STEP = 0.5;
const SURFACE = surfaceDetails();
const NO_OPTIONS = {
  item: undefined,
  colormap: undefined,
  minimum: undefined,
  maximum: undefined,
  timeStep: undefined,
  noDataColor: undefined,
};
const SURFACE_ATTRIBUTES =
  "points/vertex: depth, porosity; polygons/vertex: depth; polygons/polygon: depth, region";

type AttributeRequest = StyleRequest & { attribute: string };

const FOUND_CASES: {
  name: string;
  details: StyleDetails;
  request: AttributeRequest;
  route: string;
}[] = [
  {
    name: "the polygon attribute before the same-name vertex one",
    details: SURFACE,
    request: { attribute: "depth" },
    route: "mesh/polygons/polygon/attribute",
  },
  {
    name: "the polygons vertex attribute before the points one, given the location",
    details: SURFACE,
    request: { attribute: "depth", location: "vertex" },
    route: "mesh/polygons/vertex/attribute",
  },
  {
    name: "the points attribute, given the target",
    details: SURFACE,
    request: { attribute: "depth", target: "points" },
    route: "mesh/points/vertex/attribute",
  },
  {
    name: "a points-only attribute",
    details: SURFACE,
    request: { attribute: "porosity" },
    route: "mesh/points/vertex/attribute",
  },
  {
    name: "the polyhedra attribute before the points one",
    details: SOLID,
    request: { attribute: "depth" },
    route: "mesh/polyhedra/vertex/attribute",
  },
  {
    name: "the blocks attribute before the surfaces one, the target coming before the location",
    details: MODEL,
    request: { attribute: "depth" },
    route: "model/blocks/vertex/attribute",
  },
  {
    name: "the surfaces attribute, given the target",
    details: MODEL,
    request: { attribute: "depth", target: "surfaces" },
    route: "model/surfaces/polygon/attribute",
  },
  {
    name: "a lines edge attribute",
    details: MODEL,
    request: { attribute: "length" },
    route: "model/lines/edge/attribute",
  },
];

const ERROR_CASES: { details: StyleDetails; request: AttributeRequest; message: string }[] = [
  {
    details: imageDetails(IMAGE_ID, "raster"),
    request: { attribute: "depth" },
    message: '"raster" is an image: images have no attributes',
  },
  {
    details: imageDetails(IMAGE_ID, "raster"),
    request: { attribute: "depth", target: "cells", location: "cell" },
    message: '"raster" is an image: images have no attributes',
  },
  {
    details: SURFACE,
    request: { attribute: "depth", componentIds: ["surface-1"] },
    message: "componentIds only applies to model corners, lines, surfaces, blocks",
  },
  {
    details: MODEL,
    request: { attribute: "depth", componentIds: ["surface-1"] },
    message: "componentIds needs a target: corners, lines, surfaces or blocks",
  },
  {
    details: SURFACE,
    request: { attribute: "depth", target: "cells" },
    message: '"cells" is not available on "surface"; available: points, edges, polygons',
  },
  {
    details: MODEL,
    request: { attribute: "depth", target: "points", componentIds: ["surface-1"] },
    message: "Model points carry no attributes; color corners, lines, surfaces or blocks",
  },
  {
    details: SURFACE,
    request: { attribute: "pressure" },
    message: `Attribute "pressure" not found on "surface". Available: ${SURFACE_ATTRIBUTES}`,
  },
  {
    details: SURFACE,
    request: { attribute: "region", location: "vertex" },
    message: `Attribute "region" not found on "surface". Available: ${SURFACE_ATTRIBUTES}`,
  },
  {
    details: SURFACE,
    request: { attribute: "porosity", target: "polygons" },
    message: `Attribute "porosity" not found on "surface". Available: ${SURFACE_ATTRIBUTES}`,
  },
  {
    details: { ...SURFACE, attributes: [] },
    request: { attribute: "depth" },
    message: 'Attribute "depth" not found on "surface". Available: none',
  },
];

describe("the attribute plan of a data", () => {
  test.each(FOUND_CASES)("picks $name", ({ details, request, route }) => {
    expect(attributeCall(details, request)).toStrictEqual(
      routeCall(route, [details.id], {
        componentIds: undefined,
        name: request.attribute,
        ...NO_OPTIONS,
      }),
    );
  });

  test("passes the colormap options and the model componentIds to the route", () => {
    const options = {
      item: 1,
      colormap: "batlow",
      minimum: 0,
      maximum: RANGE_MAXIMUM,
      timeStep: TIME_STEP,
      noDataColor: "#00000000",
    };

    expect(
      attributeCall(MODEL, {
        attribute: "depth",
        target: "surfaces",
        componentIds: ["surface-1"],
        location: "polygon",
        ...options,
      }),
    ).toStrictEqual(
      routeCall("model/surfaces/polygon/attribute", [MODEL_ID], {
        componentIds: ["surface-1"],
        name: "depth",
        ...options,
      }),
    );
  });

  test.each(ERROR_CASES)(
    "refuses $request on $details.name: $message",
    ({ details, request, message }) => {
      expect(() => attributeCall(details, request)).toThrow(new StylePlanError(message));
    },
  );
});
