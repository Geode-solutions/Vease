import path from "node:path";

import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { loadFile, loadLaunchFiles, waitForAppReady } from "~~/utils/launch_files";
import { loadResponse, projectResponse } from "@vease_tests/utils/desktop_main_harness";
import { consola } from "consola";

vi.setConfig({ testTimeout: 10_000 });

const BASE_URL = "http://localhost:4000";
const POLL_INTERVAL_MS = 1000;

const mocks = vi.hoisted(() => ({
  getIsAppReady: vi.fn<(baseUrl: string) => Promise<unknown>>(),
  statSync: vi.fn<(path: string) => { isFile: () => boolean }>(),
  openAsBlob: vi.fn<(path: string) => Promise<Blob>>(),
}));

vi.mock(import("@geode/opengeodeweb-front/shared/scripts.js"), () => ({
  getIsAppReady: mocks.getIsAppReady,
}));

vi.mock(import("node:fs"), async (importOriginal) => {
  const actual = await importOriginal();
  const fsMocks = { statSync: mocks.statSync, openAsBlob: mocks.openAsBlob };
  const mocked = { ...actual, ...fsMocks, default: { ...actual, ...fsMocks } };
  // oxlint-disable-next-line no-unsafe-type-assertion -- mock only implements the members this codebase calls, not node:fs's full overload set
  return mocked as unknown as typeof actual;
});

describe("launch files (electron main process) utils", () => {
  describe("waitForAppReady()", () => {
    afterEach(() => {
      vi.useRealTimers();
    });

    test("polls until the app reports it is ready", async () => {
      vi.useFakeTimers();
      mocks.getIsAppReady
        .mockRejectedValueOnce(new Error("not reachable"))
        .mockResolvedValueOnce({ isReady: false })
        .mockResolvedValueOnce({ isReady: true });

      const ready = waitForAppReady(BASE_URL);
      await vi.advanceTimersByTimeAsync(POLL_INTERVAL_MS * 2);
      await ready;

      expect(mocks.getIsAppReady).toHaveBeenCalledTimes(3);
    });

    test("throws when the app is never ready", async () => {
      mocks.getIsAppReady.mockResolvedValue({ isReady: false });

      await expect(waitForAppReady(BASE_URL, -1)).rejects.toThrow("App not ready");
    });
  });

  describe("loadFile()", () => {
    const fetchMock = vi.fn<typeof fetch>();

    beforeEach(() => {
      vi.stubGlobal("fetch", fetchMock);
      mocks.openAsBlob.mockResolvedValue(new Blob(["data"]));
    });

    afterEach(() => {
      vi.unstubAllGlobals();
    });

    test("returns every data loaded from the file", async () => {
      const items = [
        { id: "id-1", name: "first_surf", geode_object_type: "TriangulatedSurface3D" },
        { id: "id-2", name: "second_surf", geode_object_type: "TriangulatedSurface3D" },
      ];
      fetchMock.mockResolvedValueOnce(Response.json({ response: { data: items } }));

      await expect(loadFile(BASE_URL, "/data/two.ts")).resolves.toStrictEqual({ data: items });
    });

    test("returns the opened project", async () => {
      fetchMock.mockResolvedValueOnce(projectResponse());

      await expect(loadFile(BASE_URL, "/data/scene.vease")).resolves.toStrictEqual({
        project: "scene.vease",
      });
    });

    test("throws on an unexpected answer", async () => {
      fetchMock.mockResolvedValueOnce(Response.json({ response: {} }));

      await expect(loadFile(BASE_URL, "/data/a.vtu")).rejects.toThrow("Unexpected load response");
    });
  });

  describe("loadLaunchFiles()", () => {
    const fetchMock = vi.fn<typeof fetch>();

    beforeEach(() => {
      vi.stubGlobal("fetch", fetchMock);
      vi.stubEnv("OWD", "/launch");
      mocks.getIsAppReady.mockResolvedValue({ isReady: true });
      mocks.openAsBlob.mockResolvedValue(new Blob(["data"]));
      mocks.statSync.mockImplementation((filePath) => ({
        isFile: (): boolean => !filePath.includes("missing"),
      }));
      vi.spyOn(consola, "success").mockReturnValue(undefined);
      vi.spyOn(consola, "warn").mockReturnValue(undefined);
      vi.spyOn(consola, "error").mockReturnValue(undefined);
    });

    afterEach(() => {
      vi.unstubAllGlobals();
      vi.unstubAllEnvs();
    });

    test("loads each existing file in order once the app is ready", async () => {
      fetchMock.mockResolvedValueOnce(loadResponse()).mockResolvedValueOnce(loadResponse());

      await loadLaunchFiles(BASE_URL, ["a.og_brep", "missing.vtu", "/data/b.vtu"]);

      expect(mocks.getIsAppReady).toHaveBeenCalledWith(BASE_URL);
      expect(mocks.openAsBlob.mock.calls).toStrictEqual([
        [path.resolve("/launch", "a.og_brep")],
        [path.resolve("/data/b.vtu")],
      ]);
      expect(fetchMock).toHaveBeenCalledTimes(2);
      expect(fetchMock).toHaveBeenCalledWith(
        `${BASE_URL}/api/controller/data/load`,
        expect.objectContaining({ method: "POST" }),
      );
      expect(fetchMock.mock.calls[0]?.[1]?.body).toBeInstanceOf(FormData);
    });

    test("keeps loading the other files when one fails", async () => {
      fetchMock
        .mockResolvedValueOnce(new Response("File type not allowed", { status: 400 }))
        .mockResolvedValueOnce(loadResponse());

      await loadLaunchFiles(BASE_URL, ["a.txt", "b.vtu"]);

      expect(fetchMock).toHaveBeenCalledTimes(2);
    });

    test("loads nothing when the app is never ready", async () => {
      mocks.getIsAppReady.mockRejectedValue(new Error("App not ready"));
      vi.useFakeTimers();

      const loading = loadLaunchFiles(BASE_URL, ["a.vtu"]);
      await vi.runAllTimersAsync();
      await loading;

      expect(fetchMock).not.toHaveBeenCalled();

      vi.useRealTimers();
    });

    test("warns about the extra projects even when the app is never ready", async () => {
      mocks.getIsAppReady.mockRejectedValue(new Error("App not ready"));
      vi.useFakeTimers();

      const loading = loadLaunchFiles(BASE_URL, ["one.vease", "two.vease"]);
      await vi.runAllTimersAsync();
      await loading;

      expect(consola.warn).toHaveBeenCalledWith(
        `[Electron] Skipping ${path.resolve("/launch", "two.vease")}: only one .vease project can be opened`,
      );
      expect(fetchMock).not.toHaveBeenCalled();

      vi.useRealTimers();
    });

    test("opens the project before the data files", async () => {
      fetchMock
        .mockResolvedValueOnce(projectResponse())
        .mockResolvedValueOnce(loadResponse())
        .mockResolvedValueOnce(loadResponse());

      await loadLaunchFiles(BASE_URL, ["a.vtu", "scene.vease", "b.vtu"]);

      expect(mocks.openAsBlob.mock.calls).toStrictEqual([
        [path.resolve("/launch", "scene.vease")],
        [path.resolve("/launch", "a.vtu")],
        [path.resolve("/launch", "b.vtu")],
      ]);
      expect(consola.success).toHaveBeenCalledWith(
        `[Electron] Opened project ${path.resolve("/launch", "scene.vease")}`,
      );
      expect(consola.error).not.toHaveBeenCalled();
    });

    test("opens only the first project", async () => {
      fetchMock
        .mockResolvedValueOnce(projectResponse("one.vease"))
        .mockResolvedValueOnce(loadResponse());

      await loadLaunchFiles(BASE_URL, ["one.vease", "two.vease", "a.vtu"]);

      expect(mocks.openAsBlob.mock.calls).toStrictEqual([
        [path.resolve("/launch", "one.vease")],
        [path.resolve("/launch", "a.vtu")],
      ]);
      expect(consola.warn).toHaveBeenCalledWith(
        `[Electron] Skipping ${path.resolve("/launch", "two.vease")}: only one .vease project can be opened`,
      );
    });

    test("recognizes a project whatever the extension case", async () => {
      fetchMock
        .mockResolvedValueOnce(projectResponse("SCENE.VEASE"))
        .mockResolvedValueOnce(loadResponse());

      await loadLaunchFiles(BASE_URL, ["a.vtu", "SCENE.VEASE"]);

      expect(mocks.openAsBlob.mock.calls[0]).toStrictEqual([
        path.resolve("/launch", "SCENE.VEASE"),
      ]);
    });

    test("recognizes a project file named .vease", async () => {
      fetchMock
        .mockResolvedValueOnce(projectResponse(".vease"))
        .mockResolvedValueOnce(loadResponse());

      await loadLaunchFiles(BASE_URL, ["a.vtu", ".vease"]);

      expect(mocks.openAsBlob.mock.calls[0]).toStrictEqual([path.resolve("/launch", ".vease")]);
    });

    test("loads the data files when the project fails to open", async () => {
      fetchMock
        .mockResolvedValueOnce(new Response("Import failed", { status: 500 }))
        .mockResolvedValueOnce(loadResponse());

      await loadLaunchFiles(BASE_URL, ["scene.vease", "a.vtu"]);

      expect(fetchMock).toHaveBeenCalledTimes(2);
      expect(consola.error).toHaveBeenCalledExactlyOnceWith(
        `[Electron] Failed to load ${path.resolve("/launch", "scene.vease")}`,
        expect.any(Error),
      );
    });

    test("does nothing without an existing file", async () => {
      await loadLaunchFiles(BASE_URL, ["missing.vtu"]);

      expect(mocks.getIsAppReady).not.toHaveBeenCalled();
      expect(fetchMock).not.toHaveBeenCalled();
    });
  });
});
