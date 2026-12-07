import { LONG_COMMAND_TIMEOUT_MS, dispatchCommand } from "@vease_server/utils/command_bus";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { eventWithFile, handleWithStatus } from "@vease_tests/utils/server_utils";
import {
  getAllowedFileExtensions,
  type getAllowedGeodeObjectTypes,
  type saveViewableFile,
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

vi.mock(import("@vease_server/utils/command_bus"), async (importOriginal) => ({
  ...(await importOriginal()),
  dispatchCommand: vi.fn<(command: string, params: unknown) => Promise<never>>(),
}));

const INTERNAL_SERVER_ERROR = 500;

describe("the POST /api/controller/data/load endpoint with a .vease project", () => {
  beforeEach(() => {
    vi.spyOn(consola, "error").mockReturnValue(undefined);
    vi.mocked(dispatchCommand).mockReset();
  });

  test("relays a .vease file to the browser as a project import", async () => {
    vi.mocked(stageDownload).mockReturnValue("import-token");
    vi.mocked(dispatchCommand).mockResolvedValue({});

    await expect(handler(eventWithFile("scene.vease"))).resolves.toStrictEqual({
      statusCode: 200,
      response: { project: "scene.vease" },
    });
    expect(stageDownload).toHaveBeenCalledWith(Buffer.from("binary-data"), "scene.vease");
    expect(dispatchCommand).toHaveBeenCalledWith(
      "import-project",
      { downloadUrl: "/api/controller/files/download?token=import-token", filename: "scene.vease" },
      { timeout: LONG_COMMAND_TIMEOUT_MS },
    );
    expect(getAllowedFileExtensions).not.toHaveBeenCalled();
    expect(uploadFile).not.toHaveBeenCalled();
  });

  test("discards the staged project when the import fails", async () => {
    const actual = await vi.importActual<{ stageDownload: typeof stageDownload }>(
      "@vease_server/utils/file_transfer",
    );
    const token = actual.stageDownload(Buffer.from("binary-data"), "scene.vease");
    vi.mocked(stageDownload).mockReturnValue(token);
    vi.mocked(dispatchCommand).mockRejectedValue(new Error("Vease did not answer in time"));

    await expect(handleWithStatus(handler, eventWithFile("scene.vease"))).resolves.toMatchObject({
      body: { code: INTERNAL_SERVER_ERROR, description: "Vease did not answer in time" },
      status: INTERNAL_SERVER_ERROR,
    });
    expect(takeDownload(token)).toBeUndefined();
  });
});
