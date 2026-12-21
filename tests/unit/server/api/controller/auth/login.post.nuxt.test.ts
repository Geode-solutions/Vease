import { beforeEach, describe, expect, test, vi } from "vitest";
import { consola } from "consola";
import { dispatchCommand } from "@vease_server/utils/command_bus";
import { eventWithBody } from "@vease_tests/utils/server_utils";
import { getResponseStatus } from "h3";
import login from "@vease_server/api/controller/auth/login.post";

vi.setConfig({ testTimeout: 10_000 });

// A mock resolving to never fits every result type of the generic dispatchCommand
vi.mock(import("@vease_server/utils/command_bus"), () => ({
  dispatchCommand: vi.fn<(command: string, params: unknown) => Promise<never>>(),
}));

const BAD_REQUEST = 400;
const PARAMS = { custom_token: "custom-token" };
const RESULT = { email: "test@example.com" };

const INVALID_BODIES = [
  { reason: "a missing custom_token", body: {} },
  { reason: "an empty custom_token", body: { custom_token: "" } },
  { reason: "an extra key", body: { custom_token: "custom-token", email: "test@example.com" } },
];

describe("the POST /api/controller/auth/login endpoint", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(consola, "error").mockReturnValue(undefined);
  });

  test("forwards the custom token to the auth-login command", async () => {
    vi.mocked(dispatchCommand).mockResolvedValue(RESULT);

    await expect(login(eventWithBody(PARAMS))).resolves.toStrictEqual({
      statusCode: 200,
      response: RESULT,
    });
    expect(dispatchCommand).toHaveBeenCalledWith("auth-login", PARAMS);
  });

  test.each(INVALID_BODIES)("rejects $reason with 400", async ({ body }) => {
    const event = eventWithBody(body);

    await expect(login(event)).resolves.toMatchObject({ code: BAD_REQUEST });
    expect(getResponseStatus(event)).toBe(BAD_REQUEST);
    expect(dispatchCommand).not.toHaveBeenCalled();
  });
});
