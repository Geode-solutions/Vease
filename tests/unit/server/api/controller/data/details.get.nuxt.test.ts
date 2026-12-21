import {
  IMAGE_DETAILS,
  MESH_DETAILS,
  MESH_ID,
  MODEL_DETAILS,
} from "@vease_tests/utils/data_details_route_fixtures";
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
const INTERNAL_SERVER_ERROR = 500;
const DATA_ID = MESH_ID;

const DETAILS_CASES = [
  { kind: "a mesh with its element styles", details: MESH_DETAILS },
  { kind: "a model with its components", details: MODEL_DETAILS },
  { kind: "an image with its dimension", details: IMAGE_DETAILS },
];

describe("the GET /api/controller/data/details endpoint", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(consola, "error").mockReturnValue(undefined);
  });

  test.each(DETAILS_CASES)("answers the details of $kind", async ({ details }) => {
    vi.mocked(dispatchCommand).mockResolvedValue(details);

    await expect(handler(detailsEvent(details.id))).resolves.toStrictEqual({
      statusCode: 200,
      response: details,
    });
    expect(dispatchCommand).toHaveBeenCalledWith("data-details", { id: details.id });
  });

  test("fails on a style group that does not match its schema", async () => {
    const style = { ...MESH_DETAILS.style, points: { visibility: "hidden" } };
    vi.mocked(dispatchCommand).mockResolvedValue({ ...MESH_DETAILS, style });
    const event = detailsEvent(DATA_ID);

    await expect(handler(event)).resolves.toMatchObject({ code: INTERNAL_SERVER_ERROR });
    expect(getResponseStatus(event)).toBe(INTERNAL_SERVER_ERROR);
  });

  test("forwards the viewerId to data-details", async () => {
    vi.mocked(dispatchCommand).mockResolvedValue(MESH_DETAILS);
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
