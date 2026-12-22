import {
  LATE_REPLY_WAIT_MS,
  LONG_COMMAND_TIMEOUT_MS,
  resetCommandBus,
  subscribeCommands,
} from "@vease_server/utils/command_bus";
import {
  type PushMock,
  createSink,
  failTo,
  pushedCommand,
  replyTo,
} from "@vease_tests/utils/command_bus_harness";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { eventWithFile, handleWithStatus } from "@vease_tests/utils/server_utils";
import {
  getAllowedFileExtensions,
  getAllowedGeodeObjectTypes,
  saveViewableFile,
  uploadFile,
} from "@vease_server/utils/data_file";
import { stageDownload, takeDownload } from "@vease_server/utils/file_transfer";
import { consola } from "consola";
import handler from "@vease_server/api/controller/data/load.post";

vi.setConfig({ testTimeout: 10_000 });

vi.mock(import("@vease_server/utils/data_file"), () => ({
  getAllowedFileExtensions: vi.fn<typeof getAllowedFileExtensions>(),
  getAllowedGeodeObjectTypes: vi.fn<typeof getAllowedGeodeObjectTypes>(),
  uploadFile: vi.fn<typeof uploadFile>(),
  saveViewableFile: vi.fn<typeof saveViewableFile>(),
}));

vi.mock(import("@vease_server/utils/file_transfer"), async (importOriginal) => ({
  ...(await importOriginal()),
  stageDownload: vi.fn<typeof stageDownload>(),
}));

// A saved item, as the back answers it, then as the route does
const ITEM = {
  id: "item-1",
  name: "model",
  geode_object_type: "BRep",
  viewer_object_type: "model",
};
const LOADED = {
  id: "item-1",
  name: "model",
  geodeObjectType: "BRep",
  viewerObjectType: "model",
};
const INTERNAL_SERVER_ERROR = 500;
const CONFLICT = 409;
const ONCE = 1;
const HALF = 2;

// Waits for the browser to receive its nth command, and answers it
async function reply(push: PushMock, call: number): Promise<void> {
  await vi.waitFor(() => {
    expect(push.mock.calls.length).toBeGreaterThan(call);
  });
  replyTo(push, call);
}

// The import times out while the browser still runs it
async function timeOutImport(push: PushMock): Promise<void> {
  const imported = handler(eventWithFile("scene.vease"));
  await vi.waitFor(() => {
    expect(push).toHaveBeenCalledTimes(ONCE);
  });
  await vi.advanceTimersByTimeAsync(LONG_COMMAND_TIMEOUT_MS);

  await expect(imported).resolves.toMatchObject({ code: INTERNAL_SERVER_ERROR });
}

describe("the POST /api/controller/data/load endpoint with a .vease project", () => {
  let push = createSink();

  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(consola, "error").mockReturnValue(undefined);
    resetCommandBus();
    push = createSink();
    subscribeCommands({ push });
    vi.mocked(stageDownload).mockReturnValue("import-token");
    vi.mocked(getAllowedFileExtensions).mockResolvedValue(["msh"]);
    vi.mocked(uploadFile).mockResolvedValue(undefined);
    vi.mocked(getAllowedGeodeObjectTypes).mockResolvedValue(["BRep"]);
    vi.mocked(saveViewableFile).mockResolvedValue({ data: [ITEM] });
  });

  afterEach(() => {
    // Settles a running import, so that the next test does not wait for it
    resetCommandBus();
    vi.useRealTimers();
  });

  test("relays a .vease file to the browser as a project import", async () => {
    const imported = handler(eventWithFile("scene.vease"));
    await reply(push, 0);

    await expect(imported).resolves.toStrictEqual({
      statusCode: 200,
      response: { project: "scene.vease" },
    });
    expect(stageDownload).toHaveBeenCalledWith(Buffer.from("binary-data"), "scene.vease");
    expect(pushedCommand(push)).toMatchObject({
      command: "import-project",
      params: {
        downloadUrl: "/api/controller/internal/files/download?token=import-token",
        filename: "scene.vease",
      },
      timeout: LONG_COMMAND_TIMEOUT_MS,
    });
    expect(getAllowedFileExtensions).not.toHaveBeenCalled();
    expect(uploadFile).not.toHaveBeenCalled();
  });

  test("discards the staged project when the import fails", async () => {
    const actual = await vi.importActual<{ stageDownload: typeof stageDownload }>(
      "@vease_server/utils/file_transfer",
    );
    const token = actual.stageDownload(Buffer.from("binary-data"), "scene.vease");
    vi.mocked(stageDownload).mockReturnValue(token);

    const imported = handleWithStatus(handler, eventWithFile("scene.vease"));
    await vi.waitFor(() => {
      expect(push).toHaveBeenCalledTimes(ONCE);
    });
    failTo(push, 0, "bad project");

    await expect(imported).resolves.toMatchObject({
      body: { code: INTERNAL_SERVER_ERROR, description: "bad project" },
      status: INTERNAL_SERVER_ERROR,
    });
    expect(takeDownload(token)).toBeUndefined();
  });

  test("loads a file only once a timed out import is really over in the browser", async () => {
    vi.useFakeTimers();
    await timeOutImport(push);

    const loaded = handler(eventWithFile("model.msh"));
    await vi.advanceTimersByTimeAsync(LONG_COMMAND_TIMEOUT_MS / HALF);

    expect(uploadFile).not.toHaveBeenCalled();

    // The late reply of the import, then the reply of the await-data of the loaded file
    await reply(push, 0);
    await reply(push, 1);

    await expect(loaded).resolves.toStrictEqual({ statusCode: 200, response: { data: [LOADED] } });
    expect(uploadFile).toHaveBeenCalledTimes(ONCE);
  });

  test("starts a new import only once the timed out one is over", async () => {
    vi.useFakeTimers();
    await timeOutImport(push);

    const secondImport = handler(eventWithFile("second.vease"));
    await vi.advanceTimersByTimeAsync(LONG_COMMAND_TIMEOUT_MS / HALF);

    expect(push).toHaveBeenCalledTimes(ONCE);

    await reply(push, 0);
    await reply(push, 1);

    await expect(secondImport).resolves.toStrictEqual({
      statusCode: 200,
      response: { project: "second.vease" },
    });
  });

  test("refuses a load while a timed out import still runs after the wait limit", async () => {
    vi.useFakeTimers();
    await timeOutImport(push);

    const loaded = handler(eventWithFile("model.msh"));
    await vi.advanceTimersByTimeAsync(LONG_COMMAND_TIMEOUT_MS);

    await expect(loaded).resolves.toMatchObject({ code: CONFLICT });
    await expect(loaded).resolves.toHaveProperty(
      "description",
      expect.stringContaining("still importing a project"),
    );
    expect(uploadFile).not.toHaveBeenCalled();
  });

  test("loads again once the late reply of a timed out import is given up", async () => {
    vi.useFakeTimers();
    await timeOutImport(push);
    await vi.advanceTimersByTimeAsync(LATE_REPLY_WAIT_MS);

    const loaded = handler(eventWithFile("model.msh"));
    // The await-data of the loaded file; the import never replies
    await reply(push, 1);

    await expect(loaded).resolves.toStrictEqual({ statusCode: 200, response: { data: [LOADED] } });
  });
});
