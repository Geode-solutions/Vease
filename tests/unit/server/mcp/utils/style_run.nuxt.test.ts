// Third party imports
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

// Local imports
import {
  IMAGE_ID,
  MODEL,
  MODEL_ID,
  OTHER_IMAGE_ID,
  OTHER_SURFACE_ID,
  SURFACE_ID,
  detailsReads,
  fakeController,
  imageDetails,
  requestUrl,
  routeRequests,
  surfaceDetails,
} from "@vease_tests/unit/server/mcp/utils/style_fixtures";
import {
  SENT_JSON_HEADERS,
  jsonResponse,
  stubControllerFetch,
} from "@vease_tests/unit/server/mcp/tools/controller_fetch";
import type { StyleRequest } from "@vease_server/mcp/utils/style_plan_common";
import { distinctHexColors } from "@vease_server/mcp/utils/distinct_colors";
import { runStyle } from "@vease_server/mcp/utils/style_run";
import { styleUpdated } from "@vease_tests/utils/mcp_style_harness";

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
const HALF = 0.5;

const REQUEST_ERRORS: { ids: string[]; request: StyleRequest; error: string }[] = [
  {
    ids: [MODEL_ID, SURFACE_ID],
    request: { target: "surfaces", componentIds: ["surface-1"], visibility: false },
    error: "componentIds belong to one model: give a single id with them",
  },
  {
    ids: [SURFACE_ID],
    request: { attribute: "depth", visibility: true, color: "#ff8800" },
    error: "attribute cannot be combined with visibility, color; style in a separate call",
  },
  {
    ids: [SURFACE_ID],
    request: { color: "#ff8800", location: "vertex", colormap: "batlow" },
    error: "location, colormap: only for coloring by an attribute",
  },
  {
    ids: [SURFACE_ID],
    request: { target: "polygons" },
    error: "Nothing to change: give visibility, opacity, color, size, width, coloring or attribute",
  },
  {
    ids: [SURFACE_ID],
    request: { color: "#ff8800", coloring: "random" },
    error: 'Give either a color or coloring "random", not both',
  },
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

  test.each(REQUEST_ERRORS)(
    "refuses $request before reading any data: $error",
    async ({ ids, request, error }) => {
      await expect(runStyle(ids, request)).resolves.toBe(`Error setting style: ${error}`);
      expect(fetchMock).not.toHaveBeenCalled();
    },
  );

  test("reads each data, then posts its route call as JSON", async () => {
    const result = await runStyle([SURFACE_ID], { target: "polygons", color: "#ff8800" });

    expect(detailsReads(fetchMock)).toStrictEqual([SURFACE_ID]);
    expect(fetchMock.mock.calls.at(-1)?.[1]).toStrictEqual({
      method: "POST",
      headers: new Headers(SENT_JSON_HEADERS),
      body: JSON.stringify({ ids: [SURFACE_ID], color: "#ff8800" }),
    });
    expect(routeRequests(fetchMock)).toStrictEqual([
      { route: "style/mesh/polygons/color", body: { ids: [SURFACE_ID], color: "#ff8800" } },
    ]);
    expect(result).toBe(styleUpdated({ ids: [SURFACE_ID], applied: ["color"] }));
  });

  test("reads the details and posts the route call for the viewer given", async () => {
    await runStyle([SURFACE_ID], { viewerId: "viewer_2", visibility: false });

    const viewerIds = fetchMock.mock.calls
      .map(([input]) => requestUrl(input).searchParams.get("viewerId"))
      .filter((viewerId) => viewerId !== null);

    expect(viewerIds).toStrictEqual(["viewer_2"]);
    expect(routeRequests(fetchMock)).toStrictEqual([
      {
        route: "style/mesh/visibility",
        body: { viewerId: "viewer_2", ids: [SURFACE_ID], visibility: false },
      },
    ]);
  });

  test("sends one route call carrying every id for the same change", async () => {
    const result = await runStyle([SURFACE_ID, OTHER_SURFACE_ID], {
      target: "polygons",
      visibility: false,
      color: "#ff8800",
    });

    expect(routeRequests(fetchMock)).toStrictEqual([
      {
        route: "style/mesh/polygons/visibility",
        body: { ids: [SURFACE_ID, OTHER_SURFACE_ID], visibility: false },
      },
      {
        route: "style/mesh/polygons/color",
        body: { ids: [SURFACE_ID, OTHER_SURFACE_ID], color: "#ff8800" },
      },
    ]);
    expect(result).toBe(
      styleUpdated({ ids: [SURFACE_ID, OTHER_SURFACE_ID], applied: ["visibility", "color"] }),
    );
  });

  test("draws a distinct color for every mesh", async () => {
    await runStyle([SURFACE_ID, OTHER_SURFACE_ID], { target: "polygons", coloring: "random" });

    expect(distinctHexColors).toHaveBeenCalledWith(2);
    expect(routeRequests(fetchMock)).toStrictEqual([
      { route: "style/mesh/polygons/color", body: { ids: [SURFACE_ID], color: DRAWN_COLORS[0] } },
      {
        route: "style/mesh/polygons/color",
        body: { ids: [OTHER_SURFACE_ID], color: DRAWN_COLORS[1] },
      },
    ]);
  });

  test("reports a data it cannot read and styles the others", async () => {
    const result = await runStyle([UNKNOWN_ID, SURFACE_ID], { visibility: true });

    expect(routeRequests(fetchMock)).toStrictEqual([
      { route: "style/mesh/visibility", body: { ids: [SURFACE_ID], visibility: true } },
    ]);
    expect(result).toBe(
      styleUpdated({
        ids: [SURFACE_ID],
        applied: ["visibility"],
        failed: [{ id: UNKNOWN_ID, error: `Cannot read the data: No data with id ${UNKNOWN_ID}` }],
      }),
    );
  });

  test("reports unexpected data details", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ statusCode: 200, response: { id: SURFACE_ID } }));

    await expect(runStyle([SURFACE_ID], { visibility: true })).resolves.toBe(
      "Error setting style: Unexpected data details",
    );
  });

  test("sets the opacity of every image in one call and reports the meshes", async () => {
    const result = await runStyle([IMAGE_ID, SURFACE_ID, OTHER_IMAGE_ID], { opacity: HALF });

    expect(routeRequests(fetchMock)).toStrictEqual([
      { route: "style/image/opacity", body: { ids: [IMAGE_ID, OTHER_IMAGE_ID], opacity: HALF } },
    ]);
    expect(result).toBe(
      styleUpdated({
        ids: [IMAGE_ID, OTHER_IMAGE_ID],
        applied: ["opacity"],
        failed: [{ id: SURFACE_ID, error: 'opacity only applies to images; "surface" is a mesh' }],
      }),
    );
  });

  test("hides images and meshes together, each through its own route", async () => {
    const result = await runStyle([IMAGE_ID, SURFACE_ID], { visibility: false });

    expect(routeRequests(fetchMock)).toStrictEqual([
      { route: "style/image/visibility", body: { ids: [IMAGE_ID], visibility: false } },
      { route: "style/mesh/visibility", body: { ids: [SURFACE_ID], visibility: false } },
    ]);
    expect(result).toBe(styleUpdated({ ids: [IMAGE_ID, SURFACE_ID], applied: ["visibility"] }));
  });
});
