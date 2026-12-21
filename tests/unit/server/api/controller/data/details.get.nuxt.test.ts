import { beforeEach, describe, expect, test, vi } from "vitest";
import { consola } from "consola";
import { createMockEvent } from "@vease_tests/utils/server_utils";
import { detailsEvent } from "@vease_tests/utils/controller_route_events";
import { dispatchCommand } from "@vease_server/utils/command_bus";
import { getResponseStatus } from "h3";
import handler from "@vease_server/api/controller/data/details.get";

vi.setConfig({ testTimeout: 10_000 });

// A mock resolving to never fits every result type of the generic dispatchCommand
vi.mock(import("@vease_server/utils/command_bus"), () => ({
  dispatchCommand: vi.fn<(command: string, params: unknown) => Promise<never>>(),
}));

const BAD_REQUEST = 400;
const DATA_ID = "0123456789abcdef0123456789abcdef";
// What data-details answers for a surface mesh with one vertex attribute
const DETAILS = {
  id: DATA_ID,
  name: "surface",
  geode_object_type: "PolygonalSurface3D",
  viewer_object_type: "mesh",
  targets: ["points", "edges", "polygons"],
  attributes: [
    {
      target: "points",
      location: "vertex",
      name: "elevation",
      nb_items: 1,
      min: -12.5,
      max: 40,
    },
  ],
  style: { data_id: DATA_ID, visibility: true, points: { visibility: false, size: 10 } },
};

describe("the GET /api/controller/data/details endpoint", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(consola, "error").mockReturnValue(undefined);
  });

  test("dispatches data-details with the requested id", async () => {
    vi.mocked(dispatchCommand).mockResolvedValue(DETAILS);

    await expect(handler(detailsEvent(DATA_ID))).resolves.toStrictEqual({
      statusCode: 200,
      response: DETAILS,
    });
    expect(dispatchCommand).toHaveBeenCalledWith("data-details", { id: DATA_ID });
  });

  test("forwards the viewerId to data-details", async () => {
    vi.mocked(dispatchCommand).mockResolvedValue(DETAILS);
    const event = createMockEvent({
      method: "GET",
      url: `/api/controller/data/details?id=${DATA_ID}&viewerId=viewer_2`,
    });

    await handler(event);

    expect(dispatchCommand).toHaveBeenCalledWith("data-details", {
      id: DATA_ID,
      viewerId: "viewer_2",
    });
  });

  test("details rejects an id that is not 32 chars", async () => {
    const event = detailsEvent("too-short");

    await expect(handler(event)).resolves.toMatchObject({ code: BAD_REQUEST });
    expect(getResponseStatus(event)).toBe(BAD_REQUEST);
    expect(dispatchCommand).not.toHaveBeenCalled();
  });
});
