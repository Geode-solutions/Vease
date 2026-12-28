// Node imports
import { ChildProcess, spawn } from "node:child_process";
import { openAsBlob } from "node:fs";

// Third party imports
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { consola } from "consola";

vi.setConfig({ testTimeout: 10_000 });

// The default export is mocked too: without it, the script can get the real spawn and open the browser
vi.mock(import("node:child_process"), async (importOriginal) => {
  const actual = await importOriginal();
  const spawnMock = vi.fn<typeof spawn>();
  const mocked = { ...actual, spawn: spawnMock, default: { ...actual, spawn: spawnMock } };
  // oxlint-disable-next-line no-unsafe-type-assertion -- mock only replaces spawn, not its overload set
  return mocked as unknown as typeof actual;
});

// The FormData of the test environment refuses the Blob of Node
vi.mock(import("node:fs"), async (importOriginal) => {
  const actual = await importOriginal();
  const openAsBlobMock = vi.fn<typeof openAsBlob>();
  return {
    ...actual,
    openAsBlob: openAsBlobMock,
    default: { ...actual, openAsBlob: openAsBlobMock },
  };
});

const HOST = "vease-abc-ew.a.run.app";
const APP_URL = `https://${HOST}/server`;
const READY_URL = `${APP_URL}/api/microservice/app/get_is_app_ready`;
const LOAD_URL = `${APP_URL}/api/controller/data/load`;
const INSTANCE_TOKEN = "instance_token-123";
const HTTP_UNAUTHORIZED = 401;
const HTTP_UNAVAILABLE = 503;

const LOADED_DATA = {
  data: [{ id: "data-1", name: "model", geodeObjectType: "BRep", viewerObjectType: "model" }],
};

// What the Cloud API and the instance answer; the test chooses the answers of get_is_app_ready
function answerOf(url: string, readyAnswers: Response[], loaded: object): Response {
  if (url.endsWith("/cloud_api/auth/login")) {
    return Response.json({ idToken: "id-token" });
  }
  if (url.endsWith("/cloud_api/cloud/run")) {
    return Response.json({ url: HOST, token: INSTANCE_TOKEN });
  }
  if (url === READY_URL) {
    return readyAnswers.shift() ?? Response.json({ isReady: true });
  }
  if (url === LOAD_URL) {
    return Response.json({ statusCode: 200, response: loaded });
  }
  throw new Error(`Unexpected request to ${url}`);
}

describe("cloud_load", () => {
  const fetchMock = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>();
  const { argv, exitCode } = process;

  // The script runs when it is imported
  async function runCloudLoad(
    readyAnswers: Response[] = [],
    loaded: object = LOADED_DATA,
  ): Promise<void> {
    fetchMock.mockImplementation(async (url) => {
      await Promise.resolve();
      return answerOf(url, readyAnswers, loaded);
    });
    vi.resetModules();
    await import("~~/node_scripts/cloud_load.js");
  }

  function authorizationsTo(requestedUrl: string): (string | null)[] {
    return fetchMock.mock.calls
      .filter(([url]) => url === requestedUrl)
      .map(([, init]) => new Headers(init?.headers).get("Authorization"));
  }

  beforeEach(() => {
    // Any existing file will do
    process.argv = ["node", "cloud_load.js", import.meta.filename];
    vi.mocked(openAsBlob).mockResolvedValue(new Blob(["content"]));
    vi.stubEnv("GEODE_USER_EMAIL", "user@example.com");
    vi.stubEnv("GEODE_USER_PASSWORD", "password");
    vi.stubGlobal("fetch", fetchMock);
    // The browser of the user, never started
    vi.mocked(spawn).mockReturnValue(new ChildProcess());
    consola.mockTypes(() => vi.fn<() => void>());
  });

  afterEach(() => {
    fetchMock.mockReset();
    vi.mocked(spawn).mockReset();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    consola.restoreAll();
    process.argv = argv;
    process.exitCode = exitCode;
  });

  test("opens the instance in the browser through the mocked spawn", async () => {
    await runCloudLoad();

    expect(spawn).toHaveBeenCalledExactlyOnceWith(
      expect.any(String),
      [`https://vease.geode-solutions.com/?cloud_url=${HOST}#cloud_token=${INSTANCE_TOKEN}`],
      expect.anything(),
    );
  });

  test("sends the instance token to the app server, while waiting and to load", async () => {
    await runCloudLoad([new Response("starting", { status: HTTP_UNAVAILABLE })]);

    const authorization = `Bearer ${INSTANCE_TOKEN}`;

    expect(authorizationsTo(READY_URL)).toStrictEqual([authorization, authorization]);
    expect(authorizationsTo(LOAD_URL)).toStrictEqual([authorization]);
    expect(process.exitCode).toBe(exitCode);
  });

  test.each([
    { loaded: LOADED_DATA, message: "Loaded model (id: data-1, type: BRep)" },
    { loaded: { project: "scene.vease" }, message: "Loaded the project scene.vease" },
  ])("reports $message", async ({ loaded, message }) => {
    await runCloudLoad([], loaded);

    expect(consola.success).toHaveBeenLastCalledWith(message);
    expect(consola.error).not.toHaveBeenCalled();
    expect(process.exitCode).toBe(exitCode);
  });

  test("fails at once when the instance refuses the token", async () => {
    await runCloudLoad([new Response("Unauthorized", { status: HTTP_UNAUTHORIZED })]);

    expect(authorizationsTo(READY_URL)).toHaveLength(1);
    expect(authorizationsTo(LOAD_URL)).toHaveLength(0);
    expect(process.exitCode).toBe(1);
  });
});
