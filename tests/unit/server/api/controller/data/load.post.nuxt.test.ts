import { LONG_COMMAND_TIMEOUT_MS, dispatchCommand } from "@vease_server/utils/command_bus";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { createError, getResponseStatus } from "h3";
import { eventWithFile, handleWithStatus } from "@vease_tests/utils/server_utils";
import {
  getAllowedFileExtensions,
  getAllowedGeodeObjectTypes,
  saveViewableFile,
  uploadFile,
} from "@vease_server/utils/data_file";
import { consola } from "consola";
import { fetchErrorOf } from "@vease_tests/utils/fetch_error";
import handler from "@vease_server/api/controller/data/load.post";

vi.setConfig({ testTimeout: 10_000 });

vi.mock(import("@vease_server/utils/data_file"), () => ({
  getAllowedFileExtensions: vi.fn<typeof getAllowedFileExtensions>(),
  getAllowedGeodeObjectTypes: vi.fn<typeof getAllowedGeodeObjectTypes>(),
  uploadFile: vi.fn<typeof uploadFile>(),
  saveViewableFile: vi.fn<typeof saveViewableFile>(),
}));

vi.mock(import("@vease_server/utils/command_bus"), async (importOriginal) => ({
  ...(await importOriginal()),
  dispatchCommand: vi.fn<(command: string, params: unknown) => Promise<never>>(),
}));

// Saved items, as the back answers them
const ITEM = {
  id: "item-1",
  name: "model",
  geode_object_type: "BRep",
  viewer_object_type: "model",
};
const OTHER_ITEM = {
  id: "item-2",
  name: "other",
  geode_object_type: "BRep",
  viewer_object_type: "model",
};

// The same items, as the route answers them
const LOADED = {
  id: "item-1",
  name: "model",
  geodeObjectType: "BRep",
  viewerObjectType: "model",
};
const OTHER_LOADED = {
  id: "item-2",
  name: "other",
  geodeObjectType: "BRep",
  viewerObjectType: "model",
};

const BAD_REQUEST = 400;
const BAD_GATEWAY = 502;
const INTERNAL_SERVER_ERROR = 500;

describe("the POST /api/controller/data/load endpoint", () => {
  beforeEach(() => {
    vi.spyOn(consola, "error").mockReturnValue(undefined);
    vi.mocked(getAllowedFileExtensions).mockResolvedValue(["msh", "vtk"]);
    vi.mocked(uploadFile).mockResolvedValue(undefined);
    vi.mocked(getAllowedGeodeObjectTypes).mockResolvedValue(["BRep"]);
    vi.mocked(saveViewableFile).mockResolvedValue({ data: [ITEM] });
    vi.mocked(dispatchCommand).mockReset();
    vi.mocked(dispatchCommand).mockResolvedValue({ id: "item-1" });
  });

  test("uploads an allowed file and saves it as its resolved geode object type", async () => {
    const result = await handler(eventWithFile("model.msh"));

    expect(uploadFile).toHaveBeenCalledWith(expect.objectContaining({ filename: "model.msh" }));
    expect(saveViewableFile).toHaveBeenCalledWith("model.msh", "BRep");
    expect(result).toStrictEqual({ statusCode: 200, response: { data: [LOADED] } });
  });

  test("answers only what identifies each loaded data, not the whole saved object", async () => {
    vi.mocked(saveViewableFile).mockResolvedValue({
      data: [
        {
          ...ITEM,
          binary_light_viewable: "base64-geometry",
          mesh_components: [{ geode_id: "s1", type: "Surface" }],
        },
      ],
    });

    const result = await handler(eventWithFile("model.msh"));

    expect(result).toStrictEqual({
      statusCode: 200,
      response: { data: [LOADED] },
    });
  });

  test("saves the file once per geode object type of a multi-content file", async () => {
    const types = ["TriangulatedSurface3D", "TetrahedralSolid3D"] as const;
    vi.mocked(getAllowedGeodeObjectTypes).mockResolvedValue([...types]);
    // The first save returns OTHER_ITEM, the next ones the default ITEM
    vi.mocked(saveViewableFile).mockResolvedValueOnce({ data: [OTHER_ITEM] });

    const result = await handler(eventWithFile("mesh.vtk"));

    expect(saveViewableFile).toHaveBeenNthCalledWith(1, "mesh.vtk", types[0]);
    expect(saveViewableFile).toHaveBeenNthCalledWith(2, "mesh.vtk", types[1]);
    expect(result).toStrictEqual({ statusCode: 200, response: { data: [OTHER_LOADED, LOADED] } });
  });

  test("returns and awaits every object saved from a multi-object file", async () => {
    vi.mocked(saveViewableFile).mockResolvedValue({ data: [ITEM, OTHER_ITEM] });

    const result = await handler(eventWithFile("model.msh"));

    expect(result).toStrictEqual({ statusCode: 200, response: { data: [LOADED, OTHER_LOADED] } });
    expect(vi.mocked(dispatchCommand).mock.calls).toStrictEqual([
      ["await-data", { id: "item-1" }, { timeout: LONG_COMMAND_TIMEOUT_MS }],
      ["await-data", { id: "item-2" }, { timeout: LONG_COMMAND_TIMEOUT_MS }],
    ]);
  });

  test("answers once the browser imported the saved data", async () => {
    await handler(eventWithFile("model.msh"));

    expect(dispatchCommand).toHaveBeenCalledExactlyOnceWith(
      "await-data",
      { id: "item-1" },
      { timeout: LONG_COMMAND_TIMEOUT_MS },
    );
  });

  test("fails when the browser could not import the saved data", async () => {
    vi.mocked(dispatchCommand).mockRejectedValue(
      new Error('Data "item-1" was not imported in time'),
    );

    await expect(handleWithStatus(handler, eventWithFile("model.msh"))).resolves.toMatchObject({
      body: { code: INTERNAL_SERVER_ERROR, description: 'Data "item-1" was not imported in time' },
      status: INTERNAL_SERVER_ERROR,
    });
  });

  test.each([
    ["no data list", {}],
    ["an empty data list", { data: [] }],
    ["an item without string id", { data: [ITEM, { id: 3 }] }],
    ["an item without viewer object type", { data: [{ ...ITEM, viewer_object_type: undefined }] }],
  ])("fails with a 502 when the back returns %s", async (_label, saved) => {
    vi.mocked(saveViewableFile).mockResolvedValue(saved);

    await expect(handleWithStatus(handler, eventWithFile("model.msh"))).resolves.toMatchObject({
      body: { code: BAD_GATEWAY, name: "The back returned no data id" },
      status: BAD_GATEWAY,
    });
    expect(dispatchCommand).not.toHaveBeenCalled();
  });

  test("returns a 400 error response when no file field is present", async () => {
    await expect(handleWithStatus(handler, eventWithFile(undefined))).resolves.toMatchObject({
      body: { code: BAD_REQUEST, name: "No file field found" },
      status: BAD_REQUEST,
    });
    expect(uploadFile).not.toHaveBeenCalled();
  });

  test("returns a 400 error response when the file field has no filename", async () => {
    await expect(handleWithStatus(handler, eventWithFile(""))).resolves.toMatchObject({
      body: { code: BAD_REQUEST, name: "No filename found" },
      status: BAD_REQUEST,
    });
  });

  test("returns a 400 error response for a disallowed file extension before uploading", async () => {
    vi.mocked(getAllowedFileExtensions).mockResolvedValue(["vtk"]);

    await expect(handleWithStatus(handler, eventWithFile("model.msh"))).resolves.toMatchObject({
      body: { code: BAD_REQUEST, name: "File type not allowed" },
      status: BAD_REQUEST,
    });
    expect(uploadFile).not.toHaveBeenCalled();
  });

  test("returns a 400 error response when no allowed geode object type is found after upload", async () => {
    vi.mocked(getAllowedGeodeObjectTypes).mockResolvedValue([]);

    await expect(handleWithStatus(handler, eventWithFile("model.msh"))).resolves.toMatchObject({
      body: { code: BAD_REQUEST, name: "No allowed geode object type found for file" },
      status: BAD_REQUEST,
    });
    expect(saveViewableFile).not.toHaveBeenCalled();
  });

  test("forwards the status of a downstream h3 error as an error response", async () => {
    vi.mocked(uploadFile).mockRejectedValueOnce(
      createError({ statusCode: BAD_GATEWAY, statusMessage: "Back down" }),
    );

    await expect(handleWithStatus(handler, eventWithFile("model.msh"))).resolves.toMatchObject({
      body: { code: BAD_GATEWAY, name: "Back down" },
      status: BAD_GATEWAY,
    });
  });

  // Vease#961: only the status line of the back response was kept
  test("answers with the status and reason of a file the back cannot load", async () => {
    const body = {
      code: BAD_REQUEST,
      name: "Bad Request",
      description: "Cannot load BRep from file: model.msh. Unsupported version 5",
    };
    vi.mocked(saveViewableFile).mockRejectedValueOnce(await fetchErrorOf(body));

    await expect(handleWithStatus(handler, eventWithFile("model.msh"))).resolves.toStrictEqual({
      body,
      status: BAD_REQUEST,
    });
  });

  test("turns an unexpected downstream exception into a 500 error response", async () => {
    vi.mocked(saveViewableFile).mockRejectedValueOnce(new Error("disk full"));

    const event = eventWithFile("model.msh");

    await expect(handler(event)).resolves.toStrictEqual({
      code: INTERNAL_SERVER_ERROR,
      name: "Internal Server Error",
      description: "disk full",
    });
    expect(getResponseStatus(event)).toBe(INTERNAL_SERVER_ERROR);
  });
});
