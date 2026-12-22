import { CAMERA, CAMERA_POSITIONS } from "@vease_tests/utils/view_route_fixtures";
import { beforeEach, describe, expect, test, vi } from "vitest";
import camera from "@vease_server/api/controller/view/camera.post";
import { consola } from "consola";
import { dispatchCommand } from "@vease_server/utils/command_bus";
import { eventWithBody } from "@vease_tests/utils/server_utils";
import focus from "@vease_server/api/controller/view/focus.post";
import { getResponseStatus } from "h3";
import lookAt from "@vease_server/api/controller/view/look_at.post";
import orient from "@vease_server/api/controller/view/orient.post";
import reset from "@vease_server/api/controller/view/reset.post";
import restore from "@vease_server/api/controller/view/restore.post";
import save from "@vease_server/api/controller/view/save.post";
import scene from "@vease_server/api/controller/view/scene.post";

vi.setConfig({ testTimeout: 10_000 });

// A mock resolving to never fits every result type of the generic dispatchCommand
vi.mock(import("@vease_server/utils/command_bus"), () => ({
  dispatchCommand: vi.fn<(command: string, params: unknown) => Promise<never>>(),
}));

const BAD_REQUEST = 400;
const INTERNAL_SERVER_ERROR = 500;
const DATA_ID = "0123456789abcdef0123456789abcdef";
const POSITION_ID = 7;
const Z_SCALING = 2.5;

const ROUTES = [
  { route: "reset", handler: reset, command: "reset-view", params: {}, result: {} },
  {
    route: "focus",
    handler: focus,
    command: "focus-view",
    params: { id: DATA_ID },
    result: { id: DATA_ID },
  },
  {
    route: "focus",
    handler: focus,
    command: "focus-view",
    params: { id: DATA_ID, componentIds: ["corner-1"] },
    result: { id: DATA_ID },
  },
  {
    route: "orient",
    handler: orient,
    command: "orient-view",
    params: { orientation: "zplus" },
    result: { orientation: "zplus" },
  },
  {
    route: "look_at",
    handler: lookAt,
    command: "look-at-view",
    params: { center: [1, 2, 3], direction: [0, 0, 1], viewUp: [0, 1, 0], viewAngle: 30 },
    result: { camera: CAMERA },
  },
  {
    route: "look_at",
    handler: lookAt,
    command: "look-at-view",
    params: { id: DATA_ID, componentIds: ["corner-1"], direction: [1, 0, 0] },
    result: {},
  },
  {
    route: "save",
    handler: save,
    command: "save-view",
    params: { name: "top" },
    result: { positions: CAMERA_POSITIONS },
  },
  {
    route: "camera",
    handler: camera,
    command: "camera-view",
    params: { position: [1, 2, 3], focalPoint: [0, 0, 0], azimuth: 30, elevation: -10, zoom: 1.5 },
    result: { camera: CAMERA },
  },
  {
    route: "restore",
    handler: restore,
    command: "restore-view",
    params: { positionId: POSITION_ID },
    result: { positionId: POSITION_ID, name: "top" },
  },
  {
    route: "scene",
    handler: scene,
    command: "set-scene",
    params: { zScaling: Z_SCALING, backgroundColor: "#202020", axes: false, grid: true },
    result: { zScaling: Z_SCALING, backgroundColor: "#202020", axes: false, grid: true },
  },
];

const INVALID_BODIES = [
  { route: "reset", handler: reset, reason: "a stray action", body: { action: "reset" } },
  { route: "focus", handler: focus, reason: "no id", body: {} },
  { route: "focus", handler: focus, reason: "a short id", body: { id: "short" } },
  {
    route: "focus",
    handler: focus,
    reason: "an empty componentIds list",
    body: { id: DATA_ID, componentIds: [] },
  },
  { route: "orient", handler: orient, reason: "no orientation", body: {} },
  {
    route: "orient",
    handler: orient,
    reason: "an unknown orientation",
    body: { orientation: "up" },
  },
  { route: "look_at", handler: lookAt, reason: "no direction", body: { center: [0, 0, 0] } },
  {
    route: "look_at",
    handler: lookAt,
    reason: "a 2D direction",
    body: { center: [0, 0, 0], direction: [0, 1] },
  },
  {
    route: "look_at",
    handler: lookAt,
    reason: "a short id",
    body: { id: "short", direction: [0, 0, 1] },
  },
  {
    route: "look_at",
    handler: lookAt,
    reason: "an empty componentIds list",
    body: { id: DATA_ID, componentIds: [], direction: [0, 0, 1] },
  },
  {
    route: "look_at",
    handler: lookAt,
    reason: "a flat view angle",
    body: { center: [0, 0, 0], direction: [0, 0, 1], viewAngle: 180 },
  },
  {
    route: "look_at",
    handler: lookAt,
    reason: "a stray param",
    body: { center: [0, 0, 0], direction: [0, 0, 1], position: [1, 1, 1] },
  },
  { route: "save", handler: save, reason: "an empty name", body: { name: "" } },
  { route: "camera", handler: camera, reason: "a 2D position", body: { position: [1, 2] } },
  { route: "camera", handler: camera, reason: "a zero zoom", body: { zoom: 0 } },
  { route: "camera", handler: camera, reason: "a flat view angle", body: { viewAngle: 180 } },
  { route: "restore", handler: restore, reason: "a non integer id", body: { positionId: 1.5 } },
  { route: "scene", handler: scene, reason: "a zero zScaling", body: { zScaling: 0 } },
  {
    route: "scene",
    handler: scene,
    reason: "a malformed background color",
    body: { backgroundColor: "orange" },
  },
];

describe("the POST /api/controller/view/* endpoints", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(consola, "error").mockReturnValue(undefined);
  });

  test.each(ROUTES)(
    "view/$route forwards $params to the $command command",
    async ({ handler, command, params, result }) => {
      vi.mocked(dispatchCommand).mockResolvedValue(result);

      await expect(handler(eventWithBody(params))).resolves.toStrictEqual({
        statusCode: 200,
        response: result,
      });
      expect(dispatchCommand).toHaveBeenCalledWith(command, params);
    },
  );

  test("view/camera fails on a camera that does not match its schema", async () => {
    vi.mocked(dispatchCommand).mockResolvedValue({ camera: { ...CAMERA, viewAngle: "wide" } });
    const event = eventWithBody({ focalPoint: [0, 0, 0] });

    await expect(camera(event)).resolves.toMatchObject({ code: INTERNAL_SERVER_ERROR });
    expect(getResponseStatus(event)).toBe(INTERNAL_SERVER_ERROR);
  });

  test.each(INVALID_BODIES)("view/$route rejects $reason with 400", async ({ handler, body }) => {
    await expect(handler(eventWithBody(body))).resolves.toMatchObject({ code: BAD_REQUEST });
    expect(dispatchCommand).not.toHaveBeenCalled();
  });
});
