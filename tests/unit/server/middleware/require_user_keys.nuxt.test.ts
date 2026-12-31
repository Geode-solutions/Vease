import { beforeEach, describe, expect, test, vi } from "vitest";
import { consola } from "consola";
import { createFirebaseSigner } from "@vease_tests/utils/firebase_tokens";
import { createMockEvent } from "@vease_tests/utils/server_utils";
import { getResponseStatus } from "h3";
import { mockNuxtImport } from "@nuxt/test-utils/runtime";

vi.setConfig({ testTimeout: 10_000 });

const appConfig = { vease: { requireLogin: true } };
mockNuxtImport("useAppConfig", () => (): typeof appConfig => appConfig);

const NOT_HANDLED = 200;
const UNAUTHORIZED = 401;
const SERVICE_UNAVAILABLE = 503;
const SINGLE_FETCH = 1;
const FETCHES_WITH_RETRY = 2;

const fetchKeys = vi.fn<typeof fetch>();

// Loads the middleware again, so that no key is cached, and calls it with the token
async function checkToken(token: string): Promise<{ status: number; body: unknown }> {
  vi.resetModules();
  const { default: requireUser } = await import("@vease_server/middleware/require_user");
  const event = createMockEvent({
    method: "POST",
    url: "/api/local/app/run_back",
    headers: { authorization: `Bearer ${token}` },
  });
  const body = await requireUser(event);
  return { status: getResponseStatus(event), body };
}

function timeoutError(): DOMException {
  return new DOMException("The operation was aborted due to timeout", "TimeoutError");
}

describe("the require_user server middleware, downloading Google's signing keys", () => {
  beforeEach(() => {
    vi.spyOn(consola, "warn").mockReturnValue(undefined);
    fetchKeys.mockReset();
    vi.stubGlobal("fetch", fetchKeys);
  });

  test("lets a valid token through", async () => {
    const signer = await createFirebaseSigner();
    fetchKeys.mockResolvedValue(signer.keysResponse());

    await expect(checkToken(await signer.signToken())).resolves.toStrictEqual({
      status: NOT_HANDLED,
      body: undefined,
    });
    expect(fetchKeys).toHaveBeenCalledTimes(SINGLE_FETCH);
  });

  test("tries again once when the download times out", async () => {
    const signer = await createFirebaseSigner();
    fetchKeys.mockRejectedValueOnce(timeoutError()).mockResolvedValue(signer.keysResponse());

    await expect(checkToken(await signer.signToken())).resolves.toStrictEqual({
      status: NOT_HANDLED,
      body: undefined,
    });
    expect(fetchKeys).toHaveBeenCalledTimes(FETCHES_WITH_RETRY);
  });

  test.each([
    ["times out", timeoutError()],
    ["has no network", new TypeError("fetch failed")],
  ])("answers 503, not 401, when the download %s twice", async (_case, error) => {
    const signer = await createFirebaseSigner();
    fetchKeys.mockRejectedValue(error);

    await expect(checkToken(await signer.signToken())).resolves.toStrictEqual({
      status: SERVICE_UNAVAILABLE,
      body: {
        code: SERVICE_UNAVAILABLE,
        name: "Service Unavailable",
        description:
          "Your login could not be checked because of a network problem. Check your internet connection, then try again",
      },
    });
    expect(fetchKeys).toHaveBeenCalledTimes(FETCHES_WITH_RETRY);
  });

  test("answers 503 when the keys URL answers an error", async () => {
    const signer = await createFirebaseSigner();
    fetchKeys.mockImplementation(async () => {
      const response = await Promise.resolve(new Response("", { status: 502 }));
      return response;
    });

    await expect(checkToken(await signer.signToken())).resolves.toMatchObject({
      status: SERVICE_UNAVAILABLE,
    });
  });

  test("rejects an expired token", async () => {
    const signer = await createFirebaseSigner();
    fetchKeys.mockResolvedValue(signer.keysResponse());

    await expect(checkToken(await signer.signToken("-1h"))).resolves.toMatchObject({
      status: UNAUTHORIZED,
      body: { code: UNAUTHORIZED },
    });
    expect(fetchKeys).toHaveBeenCalledTimes(SINGLE_FETCH);
  });

  test("rejects a token signed with another key", async () => {
    const signer = await createFirebaseSigner();
    const forger = await createFirebaseSigner();
    fetchKeys.mockResolvedValue(signer.keysResponse());

    await expect(checkToken(await forger.signToken())).resolves.toMatchObject({
      status: UNAUTHORIZED,
    });
  });

  test("rejects a token whose key Google does not have", async () => {
    const signer = await createFirebaseSigner();
    fetchKeys.mockResolvedValue(Response.json({ keys: [] }));

    await expect(checkToken(await signer.signToken())).resolves.toMatchObject({
      status: UNAUTHORIZED,
    });
    expect(fetchKeys).toHaveBeenCalledTimes(SINGLE_FETCH);
  });
});
