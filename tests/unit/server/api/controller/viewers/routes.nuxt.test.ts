import { beforeEach, describe, expect, test, vi } from "vitest";
import close from "@vease_server/api/controller/viewers/close.post";
import { consola } from "consola";
import count from "@vease_server/api/controller/viewers/count.post";
import create from "@vease_server/api/controller/viewers/create.post";
import { dispatchCommand } from "@vease_server/utils/command_bus";
import { eventWithBody } from "@vease_tests/utils/server_utils";
import list from "@vease_server/api/controller/viewers/list.get";
import reset from "@vease_server/api/controller/view/reset.post";
import sync from "@vease_server/api/controller/viewers/sync.post";

vi.setConfig({ testTimeout: 10_000 });

// A mock resolving to never fits every result type of the generic dispatchCommand
vi.mock(import("@vease_server/utils/command_bus"), () => ({
  dispatchCommand: vi.fn<(command: string, params: unknown) => Promise<never>>(),
}));

const BAD_REQUEST = 400;
const TWO_VIEWERS = 2;
const TOO_MANY_VIEWERS = 5;

const ROUTES = [
  { route: "list", handler: list, command: "list-viewers", params: {} },
  { route: "create", handler: create, command: "create-viewer", params: {} },
  {
    route: "create",
    handler: create,
    command: "create-viewer",
    params: { sourceId: "viewer_1", synced: true },
  },
  { route: "close", handler: close, command: "close-viewer", params: { viewerId: "viewer_2" } },
  { route: "count", handler: count, command: "set-viewer-count", params: { count: TWO_VIEWERS } },
  { route: "sync", handler: sync, command: "sync-viewers", params: { synced: false } },
  {
    route: "sync",
    handler: sync,
    command: "sync-viewers",
    params: { synced: true, viewerIds: ["viewer_1", "viewer_2"] },
  },
  { route: "reset", handler: reset, command: "reset-view", params: { viewerId: "viewer_2" } },
];

const INVALID_BODIES = [
  { route: "close", handler: close, reason: "no viewerId", body: {} },
  { route: "create", handler: create, reason: "a bad sourceId", body: { sourceId: "scene_1" } },
  { route: "count", handler: count, reason: "a count above 4", body: { count: TOO_MANY_VIEWERS } },
  { route: "count", handler: count, reason: "a zero count", body: { count: 0 } },
  { route: "sync", handler: sync, reason: "no synced", body: {} },
  {
    route: "sync",
    handler: sync,
    reason: "a single viewer id",
    body: { synced: true, viewerIds: ["viewer_1"] },
  },
  {
    route: "sync",
    handler: sync,
    reason: "the same viewer id twice",
    body: { synced: true, viewerIds: ["viewer_1", "viewer_1"] },
  },
  { route: "reset", handler: reset, reason: "a bad viewerId", body: { viewerId: "scene_1" } },
];

describe("the /api/controller/viewers/* endpoints", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(consola, "error").mockReturnValue(undefined);
  });

  test.each(ROUTES)(
    "$route forwards $params to the $command command",
    async ({ handler, command, params }) => {
      const result = { applied: true };
      vi.mocked(dispatchCommand).mockResolvedValue(result);

      await expect(handler(eventWithBody(params))).resolves.toStrictEqual({
        statusCode: 200,
        response: result,
      });
      expect(dispatchCommand).toHaveBeenCalledWith(command, params);
    },
  );

  test.each(INVALID_BODIES)("$route rejects $reason with 400", async ({ handler, body }) => {
    await expect(handler(eventWithBody(body))).resolves.toMatchObject({ code: BAD_REQUEST });
    expect(dispatchCommand).not.toHaveBeenCalled();
  });
});
