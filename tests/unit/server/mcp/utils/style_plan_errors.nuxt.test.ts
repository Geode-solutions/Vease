// Third party imports
import {
  MODEL,
  imageDetails,
  surfaceDetails,
} from "@vease_tests/unit/server/mcp/utils/style_fixtures";

// Local imports
import {
  type StyleDetails,
  StylePlanError,
  type StyleRequest,
} from "@vease_server/mcp/utils/style_plan_common";
import { describe, expect, test, vi } from "vitest";
import { styleCalls } from "@vease_server/mcp/utils/style_plan";

vi.setConfig({ testTimeout: 10_000 });

const RANDOM_COLOR = "#d74242";
const SIZE = 2.5;
const HALF = 0.5;
const SURFACE = surfaceDetails();
const IMAGE = imageDetails();
const MODEL_WITHOUT_BLOCKS: StyleDetails = {
  ...MODEL,
  targets: ["points", "edges", "corners", "lines", "surfaces"],
};
const TARGETS_HINT = "points, edges, corners, lines, surfaces or blocks";

const ERROR_CASES: { details: StyleDetails; request: StyleRequest; message: string }[] = [
  {
    details: IMAGE,
    request: { color: "#ff8800" },
    message:
      'color cannot be set on the image "raster"; an image only takes visibility and opacity',
  },
  {
    details: IMAGE,
    request: { opacity: HALF, size: SIZE, width: 1, coloring: "random" },
    message:
      'size, width, coloring cannot be set on the image "raster"; an image only takes visibility and opacity',
  },
  {
    details: IMAGE,
    request: { target: "points", visibility: true },
    message: 'An image has no targets: style the whole image "raster" without target',
  },
  {
    details: IMAGE,
    request: { componentIds: ["surface-1"], visibility: true },
    message: "componentIds only applies to model corners, lines, surfaces, blocks",
  },
  {
    details: SURFACE,
    request: { opacity: HALF },
    message: 'opacity only applies to images; "surface" is a mesh',
  },
  {
    details: SURFACE,
    request: { target: "polygons", visibility: true, opacity: HALF },
    message: 'opacity only applies to images; "surface" is a mesh',
  },
  {
    details: MODEL,
    request: { opacity: HALF },
    message: 'opacity only applies to images; "model" is a model',
  },
  {
    details: MODEL,
    request: { target: "surfaces", opacity: HALF },
    message: 'opacity only applies to images; "model" is a model',
  },
  {
    details: SURFACE,
    request: { componentIds: ["surface-1"], visibility: true },
    message: "componentIds only applies to model corners, lines, surfaces, blocks",
  },
  {
    details: SURFACE,
    request: { target: "cells", color: "#ff8800" },
    message: '"cells" is not available on "surface"; available: points, edges, polygons',
  },
  {
    details: SURFACE,
    request: { target: "polygons", size: SIZE },
    message: "size cannot be set on mesh polygons",
  },
  {
    details: SURFACE,
    request: { target: "points", width: 1 },
    message: "width cannot be set on mesh points",
  },
  {
    details: SURFACE,
    request: { target: "edges", size: SIZE, width: 1 },
    message: "size cannot be set on mesh edges",
  },
  {
    details: SURFACE,
    request: { target: "edges", coloring: "textures" },
    message: 'coloring "textures" cannot be set on mesh edges',
  },
  {
    details: SURFACE,
    request: { target: "points", coloring: "constant" },
    message: "Give a color to set a constant coloring on mesh points",
  },
  {
    details: SURFACE,
    request: { visibility: true, size: SIZE, width: 1 },
    message: 'size, width cannot be set on the whole mesh "surface"',
  },
  {
    details: SURFACE,
    request: { coloring: "textures" },
    message: 'coloring cannot be set on the whole mesh "surface"',
  },
  {
    details: MODEL_WITHOUT_BLOCKS,
    request: { target: "blocks", visibility: false },
    message:
      '"blocks" is not available on "model"; available: points, edges, corners, lines, surfaces',
  },
  {
    details: MODEL,
    request: { target: "surfaces", size: SIZE },
    message: "size cannot be set on model surfaces",
  },
  {
    details: MODEL,
    request: { target: "lines", coloring: "textures" },
    message: 'coloring "textures" cannot be set on model lines',
  },
  {
    details: MODEL,
    request: { target: "points", componentIds: ["corner-1"], visibility: true },
    message: "componentIds only applies to model corners, lines, surfaces, blocks, not points",
  },
  {
    details: MODEL,
    request: { componentIds: ["corner-1"], visibility: true },
    message:
      "componentIds only applies to model corners, lines, surfaces, blocks, not the whole model",
  },
  {
    details: MODEL,
    request: { color: "#ff8800" },
    message: `Give a target to style a model: ${TARGETS_HINT}`,
  },
  {
    details: MODEL,
    request: { visibility: true, color: "#ff8800" },
    message: `Give a target to style a model: ${TARGETS_HINT}`,
  },
  {
    details: MODEL,
    request: { target: "polygons", visibility: true },
    message:
      '"polygons" is not a model target; use points, edges, corners, lines, surfaces, blocks',
  },
  {
    details: MODEL,
    request: { target: "edges", size: SIZE },
    message: "size cannot be set on model edges",
  },
  {
    details: MODEL,
    request: { target: "points", color: "#ff8800" },
    message: "color cannot be set on model points",
  },
];

describe("the style plan of a data", () => {
  test.each(ERROR_CASES)(
    "refuses $request on $details.name: $message",
    ({ details, request, message }) => {
      expect(() => styleCalls(details, request, RANDOM_COLOR)).toThrow(new StylePlanError(message));
    },
  );

  test("names its errors StylePlanError", () => {
    expect(() => styleCalls(MODEL, { color: "#ff8800" }, RANDOM_COLOR)).toThrow(
      expect.objectContaining({ name: "StylePlanError" }),
    );
  });
});
