import { beforeEach, describe, expect, test, vi } from "vitest";
import { dispatchCommand } from "@vease_server/utils/command_bus";
import { eventWithBody } from "@vease_tests/utils/server_utils";
import showFeature from "@vease_server/api/controller/interface/show_feature.post";

vi.setConfig({ testTimeout: 10_000 });

// A mock resolving to never fits every result type of the generic dispatchCommand
vi.mock(import("@vease_server/utils/command_bus"), () => ({
  dispatchCommand: vi.fn<(command: string, params: unknown) => Promise<never>>(),
}));

const BAD_REQUEST = 400;
const PARAMS = { featureId: "viewerTools.ruler", mode: "video" };
const SHOWN = { name: "Ruler", place: "in the toolbar", isOnPage: true };

describe("the POST /api/controller/interface/show_feature endpoint", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test("forwards the feature to the browser", async () => {
    vi.mocked(dispatchCommand, { partial: true }).mockResolvedValue(SHOWN);

    await expect(showFeature(eventWithBody(PARAMS))).resolves.toStrictEqual({
      statusCode: 200,
      response: SHOWN,
    });
    expect(dispatchCommand).toHaveBeenCalledWith("show-feature", PARAMS);
  });

  test.each([
    ["no feature", { mode: "video" }],
    ["an unknown mode", { ...PARAMS, mode: "click" }],
  ])("rejects %s with 400", async (_, body) => {
    await expect(showFeature(eventWithBody(body))).resolves.toMatchObject({ code: BAD_REQUEST });
    expect(dispatchCommand).not.toHaveBeenCalled();
  });
});
