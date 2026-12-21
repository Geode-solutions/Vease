import { CAMERA, CAMERA_POSITIONS, ORIENTATIONS } from "@vease_tests/utils/view_route_fixtures";
import { describe, expect, test, vi } from "vitest";
import { createMockEvent } from "@vease_tests/utils/server_utils";
import { dispatchCommand } from "@vease_server/utils/command_bus";
import handler from "@vease_server/api/controller/viewer/state.get";

vi.setConfig({ testTimeout: 10_000 });

// A mock resolving to never fits every result type of the generic dispatchCommand
vi.mock(import("@vease_server/utils/command_bus"), () => ({
  dispatchCommand: vi.fn<(command: string, params: unknown) => Promise<never>>(),
}));

const Z_SCALING = 2;
// The camera is left out before the viewer showed anything
const BLANK_STATE = { zScaling: 1, cameraPositions: [], orientations: ORIENTATIONS };

const STATES = [
  { kind: "a viewer that has not shown anything yet", state: BLANK_STATE },
  {
    kind: "a viewer with a camera and saved positions",
    state: {
      zScaling: Z_SCALING,
      camera: CAMERA,
      cameraPositions: CAMERA_POSITIONS,
      orientations: ORIENTATIONS,
    },
  },
];

describe("the GET /api/controller/viewer/state endpoint", () => {
  test.each(STATES)("dispatches viewer-state and answers $kind", async ({ state }) => {
    vi.mocked(dispatchCommand).mockResolvedValue(state);

    await expect(
      handler(createMockEvent({ method: "GET", url: "/api/controller/viewer/state" })),
    ).resolves.toStrictEqual({ statusCode: 200, response: state });
    expect(dispatchCommand).toHaveBeenCalledWith("viewer-state", {});
  });

  test("forwards the viewerId", async () => {
    vi.mocked(dispatchCommand).mockResolvedValue(BLANK_STATE);

    await handler(
      createMockEvent({ method: "GET", url: "/api/controller/viewer/state?viewerId=viewer_2" }),
    );

    expect(dispatchCommand).toHaveBeenCalledWith("viewer-state", { viewerId: "viewer_2" });
  });
});
