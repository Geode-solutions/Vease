// Third party imports
import {
  SOLID,
  SOLID_ID,
  SURFACE_ID,
  surfaceDetails,
} from "@vease_tests/unit/server/mcp/utils/style_fixtures";
import { routeCall } from "@vease_tests/utils/mcp_style_harness";

// Local imports
import type { StyleDetails, StyleRequest } from "@vease_server/mcp/utils/style_plan_common";
import { describe, expect, test, vi } from "vitest";
import { styleCalls } from "@vease_server/mcp/utils/style_plan";

vi.setConfig({ testTimeout: 10_000 });

const RANDOM_COLOR = "#d74242";
const SIZE = 2.5;
const SURFACE = surfaceDetails();

const MESH_CASES: { name: string; details: StyleDetails; request: StyleRequest; calls: unknown }[] =
  [
    {
      name: "an element color",
      details: SURFACE,
      request: { target: "polygons", color: "#ff8800" },
      calls: [routeCall("mesh/polygons/color", [SURFACE_ID], { color: "#ff8800" })],
    },
    {
      name: "visibility, color and textures of an element, in that order",
      details: SURFACE,
      request: { target: "polygons", visibility: false, color: "#ff8800", coloring: "textures" },
      calls: [
        routeCall("mesh/polygons/visibility", [SURFACE_ID], { visibility: false }),
        routeCall("mesh/polygons/color", [SURFACE_ID], { color: "#ff8800" }),
        routeCall("mesh/polygons/coloring", [SURFACE_ID], { coloring: "textures" }),
      ],
    },
    {
      name: "a point size",
      details: SURFACE,
      request: { target: "points", visibility: true, size: SIZE },
      calls: [
        routeCall("mesh/points/visibility", [SURFACE_ID], { visibility: true }),
        routeCall("mesh/points/size", [SURFACE_ID], { size: SIZE }),
      ],
    },
    {
      name: "an edge width",
      details: SURFACE,
      request: { target: "edges", width: 2 },
      calls: [routeCall("mesh/edges/width", [SURFACE_ID], { width: 2 })],
    },
    {
      name: "a constant coloring of polygons, switched back from textures",
      details: SURFACE,
      request: { target: "polygons", coloring: "constant" },
      calls: [routeCall("mesh/polygons/coloring", [SURFACE_ID], { coloring: "constant" })],
    },
    {
      name: "a constant coloring of points, which is only their color",
      details: SURFACE,
      request: { target: "points", coloring: "constant", color: "#00ff00" },
      calls: [routeCall("mesh/points/color", [SURFACE_ID], { color: "#00ff00" })],
    },
    {
      name: "a random coloring of an element, as the color drawn for the mesh",
      details: SURFACE,
      request: { target: "polygons", coloring: "random" },
      calls: [routeCall("mesh/polygons/color", [SURFACE_ID], { color: RANDOM_COLOR })],
    },
    {
      name: "a polyhedra color",
      details: SOLID,
      request: { target: "polyhedra", color: "#0000ff" },
      calls: [routeCall("mesh/polyhedra/color", [SOLID_ID], { color: "#0000ff" })],
    },
    {
      name: "the whole mesh visibility",
      details: SURFACE,
      request: { visibility: false },
      calls: [routeCall("mesh/visibility", [SURFACE_ID], { visibility: false })],
    },
    {
      name: "the whole mesh color",
      details: SURFACE,
      request: { color: "#ff8800" },
      calls: [routeCall("mesh/color", [SURFACE_ID], { color: "#ff8800" })],
    },
    {
      name: "a random coloring of the whole mesh",
      details: SURFACE,
      request: { visibility: true, coloring: "random" },
      calls: [
        routeCall("mesh/visibility", [SURFACE_ID], { visibility: true }),
        routeCall("mesh/color", [SURFACE_ID], { color: RANDOM_COLOR }),
      ],
    },
  ];

describe("the style plan of a data", () => {
  test.each(MESH_CASES)("plans $name on a mesh", ({ details, request, calls }) => {
    expect(styleCalls(details, request, RANDOM_COLOR)).toStrictEqual(calls);
  });
});
