// What Demo-VeaseAPI does with the cloud instance it started: wait until the app is ready, sign the
// Tab in, load a file. The token check, the routes and the page's command client are the real ones,
// Over HTTP. The Firebase sign-in, the back and the import of the page are mocked

import { afterAll, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { appServerHeaders, appServerUrl } from "@vease/utils/app_server_url";
import { connectControllerClient, controllerHandlers } from "@vease/utils/controller/index";
import { getIsAppReady, setIsAppReady } from "@ogw_shared/scripts";
import type { RouteServer } from "@vease_tests/utils/event_stream_client";
import { appMode } from "@ogw_shared/app_mode";
import { buildMultipartBody } from "@vease_tests/utils/server_utils";
import { consola } from "consola";
import { fetchSchema } from "@ogw_shared/utils/fetch_schema";
import { resetCommandBus } from "@vease_server/utils/command_bus";
import schemas from "vease/vease_typed_schemas.js";
import { serveInstance } from "@vease_tests/utils/instance_server";
import { setupActivePinia } from "@vease_tests/utils";
import { startInstance } from "@vease_tests/utils/instance_token_modes";
import { uploadFile } from "@vease_server/utils/data_file";

vi.setConfig({ testTimeout: 10_000 });

const TOKEN = "demo-instance-token";
const CUSTOM_TOKEN = "firebase-custom-token";
const EMAIL = "demo@example.com";
const FILENAME = "data.json";
const UNAUTHORIZED = 401;
const { runtimeConfig, SAVED } = vi.hoisted(() => ({
  runtimeConfig: { public: { MODE: "" } },
  SAVED: {
    data: [{ id: "data-1", name: "model", geode_object_type: "BRep", viewer_object_type: "model" }],
  },
}));
vi.mock(import("nitropack/runtime") as Promise<unknown>, () => ({
  useRuntimeConfig: (): typeof runtimeConfig => runtimeConfig,
}));

vi.mock(import("@vease_server/utils/data_file"), () => ({
  getAllowedFileExtensions: vi.fn<() => Promise<string[]>>().mockResolvedValue(["json"]),
  getAllowedGeodeObjectTypes: vi.fn<() => Promise<["BRep"]>>().mockResolvedValue(["BRep"]),
  uploadFile: vi.fn<typeof uploadFile>(),
  saveViewableFile: vi.fn<() => Promise<unknown>>().mockResolvedValue(SAVED),
}));

// The page finds a cloud instance by its https host: here it is the local server
vi.mock(import("@vease/utils/app_server_url"), async (importOriginal) => ({
  ...(await importOriginal()),
  appServerUrl: vi.fn<typeof appServerUrl>(),
}));

const { auth, data } = schemas.api.controller;

function bearer(token: string): Record<string, string> {
  return { Authorization: `Bearer ${token}` };
}

describe("the workflow of Demo-VeaseAPI", () => {
  let server: RouteServer | undefined = undefined;
  let baseURL = "";
  const signIn = vi.fn<(params: unknown) => Promise<unknown>>();

  async function login(token: string): Promise<unknown> {
    const answer = await fetchSchema({
      schema: auth.login,
      params: { customToken: CUSTOM_TOKEN },
      baseURL,
      headers: bearer(token),
    });
    return answer;
  }

  async function load(token: string): Promise<unknown> {
    const { contentType, body } = buildMultipartBody([
      { name: "file", filename: FILENAME, contentType: "application/json", data: "{}" },
    ]);
    const answer: unknown = await $fetch(data.load.$id, {
      method: "POST",
      baseURL,
      body,
      headers: { ...bearer(token), "Content-Type": contentType },
    });
    return answer;
  }

  beforeAll(async () => {
    runtimeConfig.public.MODE = appMode.CLOUD_SERVER;
    vi.stubEnv("OGW_MICROSERVICES_TOKEN", TOKEN);
    server = await serveInstance();
    baseURL = server.url;
  });

  beforeEach(() => {
    consola.mockTypes(() => vi.fn<() => void>());
    setupActivePinia();
    controllerHandlers["auth-login"] = signIn.mockResolvedValue({ email: EMAIL });
    controllerHandlers["await-data"] = vi.fn<() => Promise<unknown>>().mockResolvedValue({});
    vi.mocked(appServerUrl).mockImplementation((route) => `${baseURL}${route}`);
  });

  afterAll(() => {
    server?.close();
    resetCommandBus();
    vi.unstubAllEnvs();
    consola.restoreAll();
  });

  test("is refused at every step with a wrong token", async () => {
    const refused = { statusCode: UNAUTHORIZED };

    await expect(getIsAppReady(baseURL, bearer("wrong"))).rejects.toMatchObject(refused);
    await expect(login("wrong")).rejects.toMatchObject(refused);
    await expect(load("wrong")).rejects.toMatchObject(refused);
    expect(uploadFile).not.toHaveBeenCalled();
  });

  test("waits for the app, signs the tab in and loads a file", async () => {
    // The demo may sign in before the page listens to its commands: the server holds the request
    const signedIn = login(TOKEN);

    await expect(getIsAppReady(baseURL, bearer(TOKEN))).resolves.toMatchObject({ isReady: false });

    // The page opens with the token of the instance
    startInstance(appMode.CLOUD, TOKEN);
    connectControllerClient();
    await setIsAppReady(baseURL, true, appServerHeaders());

    await expect(getIsAppReady(baseURL, bearer(TOKEN))).resolves.toMatchObject({ isReady: true });
    await expect(signedIn).resolves.toMatchObject({ response: { email: EMAIL } });
    expect(signIn.mock.lastCall?.[0]).toStrictEqual({ customToken: CUSTOM_TOKEN });
    await expect(load(TOKEN)).resolves.toMatchObject({ response: { data: [{ id: "data-1" }] } });
  });
});
