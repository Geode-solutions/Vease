// Third party imports
import {
  IMAGE_ID,
  MODEL,
  MODEL_ID,
  imageDetails,
} from "@vease_tests/unit/server/mcp/utils/style_fixtures";
import { routeCall } from "@vease_tests/utils/mcp_style_harness";

// Local imports
import { type StyleRequest, givenProperties } from "@vease_server/mcp/utils/style_plan_common";
import { describe, expect, test, vi } from "vitest";
import { styleCalls } from "@vease_server/mcp/utils/style_plan";

vi.setConfig({ testTimeout: 10_000 });

const RANDOM_COLOR = "#d74242";
const SIZE = 2.5;
const HALF = 0.5;
const IMAGE = imageDetails();

const IMAGE_CASES: { name: string; request: StyleRequest; calls: unknown }[] = [
  {
    name: "the image visibility",
    request: { visibility: false },
    calls: [routeCall("image/visibility", [IMAGE_ID], { visibility: false })],
  },
  {
    name: "the image opacity",
    request: { opacity: HALF },
    calls: [routeCall("image/opacity", [IMAGE_ID], { opacity: HALF })],
  },
  {
    name: "a zero opacity",
    request: { opacity: 0 },
    calls: [routeCall("image/opacity", [IMAGE_ID], { opacity: 0 })],
  },
  {
    name: "the image visibility, then its opacity",
    request: { opacity: HALF, visibility: true },
    calls: [
      routeCall("image/visibility", [IMAGE_ID], { visibility: true }),
      routeCall("image/opacity", [IMAGE_ID], { opacity: HALF }),
    ],
  },
];

const MODEL_CASES: { name: string; request: StyleRequest; calls: unknown }[] = [
  {
    name: "every surface of the model",
    request: { target: "surfaces", visibility: true, color: "#ff8800" },
    calls: [
      routeCall("model/surfaces/visibility", [MODEL_ID], {
        componentIds: undefined,
        visibility: true,
      }),
      routeCall("model/surfaces/color", [MODEL_ID], { componentIds: undefined, color: "#ff8800" }),
    ],
  },
  {
    name: "a random coloring of some blocks, done by the model route",
    request: { target: "blocks", componentIds: ["block-1"], coloring: "random" },
    calls: [
      routeCall("model/blocks/coloring", [MODEL_ID], {
        componentIds: ["block-1"],
        coloring: "random",
      }),
    ],
  },
  {
    name: "a constant coloring of the corners",
    request: { target: "corners", coloring: "constant" },
    calls: [
      routeCall("model/corners/coloring", [MODEL_ID], {
        componentIds: undefined,
        coloring: "constant",
      }),
    ],
  },
  {
    name: "the whole model visibility",
    request: { visibility: false },
    calls: [routeCall("model/visibility", [MODEL_ID], { visibility: false })],
  },
  {
    name: "the model points",
    request: { target: "points", visibility: true, size: SIZE },
    calls: [
      routeCall("model/points/visibility", [MODEL_ID], { visibility: true }),
      routeCall("model/points/size", [MODEL_ID], { size: SIZE }),
    ],
  },
  {
    name: "the model edges",
    request: { target: "edges", visibility: false },
    calls: [routeCall("model/edges/visibility", [MODEL_ID], { visibility: false })],
  },
];

describe("the style plan of a data", () => {
  test.each(IMAGE_CASES)("plans $name", ({ request, calls }) => {
    expect(styleCalls(IMAGE, request, RANDOM_COLOR)).toStrictEqual(calls);
  });

  test.each(MODEL_CASES)("plans $name", ({ request, calls }) => {
    expect(styleCalls(MODEL, request, RANDOM_COLOR)).toStrictEqual(calls);
  });

  test("lists the style properties given, false and random included", () => {
    expect(
      givenProperties({ visibility: false, coloring: "random", attribute: "depth", item: 0 }),
    ).toStrictEqual(["visibility", "coloring"]);
  });

  test("lists a zero opacity as given, after the visibility", () => {
    expect(givenProperties({ opacity: 0, color: "#ff8800", visibility: true })).toStrictEqual([
      "visibility",
      "opacity",
      "color",
    ]);
  });
});
