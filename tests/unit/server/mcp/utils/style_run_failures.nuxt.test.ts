// Third party imports
import {
  MODEL,
  MODEL_ID,
  OTHER_IMAGE_ID,
  OTHER_SURFACE_ID,
  SURFACE_ID,
  fakeController,
  imageDetails,
  routeRequests,
  surfaceDetails,
} from "@vease_tests/unit/server/mcp/utils/style_fixtures";
import { styleUpdated } from "@vease_tests/utils/mcp_style_harness";

// Local imports
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import {
  jsonResponse,
  stubControllerFetch,
} from "@vease_tests/unit/server/mcp/tools/controller_fetch";
import { runStyle } from "@vease_server/mcp/utils/style_run";

vi.setConfig({ testTimeout: 10_000 });

const DRAWN_COLORS = ["#d74242", "#42d7a5", "#7442d7"];

vi.mock(import("@vease_server/mcp/utils/distinct_colors"), () => ({
  distinctHexColors: vi.fn<(count: number) => string[]>((count) => DRAWN_COLORS.slice(0, count)),
}));

const UNKNOWN_ID = "99999999999999999999999999999999";
const SURFACE = surfaceDetails();
const OTHER_SURFACE = surfaceDetails(OTHER_SURFACE_ID, "other surface");
const DETAILS = [
  SURFACE,
  OTHER_SURFACE,
  MODEL,
  imageDetails(),
  imageDetails(OTHER_IMAGE_ID, "volume"),
];

describe("the style run", () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    stubControllerFetch(fetchMock);
    fakeController(fetchMock, { details: DETAILS });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  test("reports a data the request cannot style and styles the others", async () => {
    const result = await runStyle([MODEL_ID, SURFACE_ID], { color: "#ff8800" });

    expect(result).toBe(
      styleUpdated({
        ids: [SURFACE_ID],
        applied: ["color"],
        failed: [
          {
            id: MODEL_ID,
            error:
              "Give a target to style a model: points, edges, corners, lines, surfaces or blocks",
          },
        ],
      }),
    );
  });

  test("reports the ids a route call failed for", async () => {
    fakeController(fetchMock, {
      details: DETAILS,
      routes: {
        "style/mesh/polygons/color": ({ ids }) =>
          jsonResponse({
            statusCode: 200,
            response: { ids: ids.slice(0, 1), failed: [{ id: OTHER_SURFACE_ID, error: "gone" }] },
          }),
      },
    });

    const result = await runStyle([SURFACE_ID, OTHER_SURFACE_ID], {
      target: "polygons",
      color: "#ff8800",
    });

    expect(result).toBe(
      styleUpdated({
        ids: [SURFACE_ID],
        applied: ["color"],
        failed: [{ id: OTHER_SURFACE_ID, error: "gone" }],
      }),
    );
  });

  test("fails every id of a rejected route call and keeps running the others", async () => {
    fakeController(fetchMock, {
      details: DETAILS,
      routes: {
        "style/model/visibility": () =>
          jsonResponse({ description: "Viewer not ready" }, { failed: true }),
      },
    });

    const result = await runStyle([MODEL_ID, SURFACE_ID], { visibility: false });

    expect(routeRequests(fetchMock).map(({ route }) => route)).toStrictEqual([
      "style/model/visibility",
      "style/mesh/visibility",
    ]);
    expect(result).toBe(
      styleUpdated({
        ids: [SURFACE_ID],
        applied: ["visibility"],
        failed: [{ id: MODEL_ID, error: "style/model/visibility: Viewer not ready" }],
      }),
    );
  });

  test("returns an error, each message once, when no data is styled", async () => {
    fakeController(fetchMock, {
      details: DETAILS,
      routes: {
        "style/mesh/polygons/color": () =>
          jsonResponse({ description: "Viewer not ready" }, { failed: true }),
      },
    });

    const result = await runStyle([SURFACE_ID, OTHER_SURFACE_ID, UNKNOWN_ID], {
      target: "polygons",
      color: "#ff8800",
    });

    expect(result).toBe(
      `Error setting style: Cannot read the data: No data with id ${UNKNOWN_ID}; ` +
        "style/mesh/polygons/color: Viewer not ready",
    );
  });

  test("gathers the attributes colored by every route call", async () => {
    fakeController(fetchMock, {
      details: DETAILS,
      routes: {
        "style/mesh/polygons/polygon/attribute": ({ ids }) =>
          jsonResponse({ statusCode: 200, response: { ids, attributes: [{ id: SURFACE_ID }] } }),
        "style/model/blocks/vertex/attribute": ({ ids }) =>
          jsonResponse({ statusCode: 200, response: { ids, attributes: [{ id: MODEL_ID }] } }),
      },
    });

    const result = await runStyle([SURFACE_ID, MODEL_ID], {
      attribute: "depth",
      colormap: "batlow",
    });

    expect(routeRequests(fetchMock)).toStrictEqual([
      {
        route: "style/mesh/polygons/polygon/attribute",
        body: { ids: [SURFACE_ID], name: "depth", colormap: "batlow" },
      },
      {
        route: "style/model/blocks/vertex/attribute",
        body: { ids: [MODEL_ID], name: "depth", colormap: "batlow" },
      },
    ]);
    expect(result).toBe(
      styleUpdated({
        ids: [SURFACE_ID, MODEL_ID],
        attributes: [{ id: SURFACE_ID }, { id: MODEL_ID }],
      }),
    );
  });
});
