import { HEADERS_BY_MODE, startInstance } from "@vease_tests/utils/instance_token_modes";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { cloudProject } from "@vease_tests/utils/cloud_project_fixtures";
import { importProject } from "@ogw_front/composables/project_manager";
import { importedFile } from "@vease_tests/utils/project_import_harness";
import { mockNuxtImport } from "@nuxt/test-utils/runtime";
import { runControllerCommand } from "@vease_tests/utils/controller_command";
import { setupActivePinia } from "@vease_tests/utils";
import { useAppStore } from "@ogw_front/stores/app";
import { useCloudProjectStore } from "@vease/stores/cloud_project";

vi.setConfig({ testTimeout: 10_000 });

const { fetchMock } = vi.hoisted(() => ({
  fetchMock: vi.fn<(url: string, options: { responseType: string }) => Promise<Blob>>(),
}));

mockNuxtImport("$fetch", () => fetchMock);

vi.mock(import("@ogw_front/composables/project_manager"), () => ({
  importProject: vi.fn<typeof importProject>(),
  exportProject: vi.fn<() => Promise<{ result: Blob }>>(),
}));

vi.mock(import("@ogw_front/stores/app"), () => ({
  useAppStore: vi.fn<typeof useAppStore>(),
}));

const PROJECT_CONTENT = "PK\u0003\u0004project";
const DOWNLOAD_URL = "/api/controller/internal/files/download?token=import-token";
const APP_BASE_URL = "https://session.a.run.app:443/server";

describe("the import-project controller handler", () => {
  beforeEach(() => {
    setupActivePinia();
    fetchMock.mockResolvedValue(new Blob([PROJECT_CONTENT]));
    vi.mocked(useAppStore).mockReturnValue(
      // oxlint-disable-next-line no-unsafe-type-assertion -- established pattern for mocking partial stores
      { base_url: APP_BASE_URL } as unknown as ReturnType<typeof useAppStore>,
    );
  });

  test("imports the downloaded project", async () => {
    await expect(
      runControllerCommand("import-project", {
        downloadUrl: DOWNLOAD_URL,
        filename: "scene.vease",
      }),
    ).resolves.toStrictEqual({});

    expect(fetchMock).toHaveBeenCalledWith(`${APP_BASE_URL}${DOWNLOAD_URL}`, {
      responseType: "blob",
      headers: {},
    });
    expect(importedFile().name).toBe("scene.vease");
    await expect(importedFile().text()).resolves.toBe(PROJECT_CONTENT);
  });

  test.each(HEADERS_BY_MODE)(
    "downloads the project with the headers $headers in $mode mode",
    async ({ mode, headers }) => {
      startInstance(mode);

      await runControllerCommand("import-project", {
        downloadUrl: DOWNLOAD_URL,
        filename: "scene.vease",
      });

      expect(fetchMock).toHaveBeenLastCalledWith(`${APP_BASE_URL}${DOWNLOAD_URL}`, {
        responseType: "blob",
        headers,
      });
    },
  );

  test("unlinks the cloud project before importing, even when the import fails", async () => {
    const store = useCloudProjectStore();
    store.setCurrent(cloudProject("opened"));
    const projectsWhileImporting: unknown[] = [];
    vi.mocked(importProject).mockImplementationOnce(async () => {
      projectsWhileImporting.push(store.current);
      await Promise.resolve();
      throw new Error("refused");
    });

    await expect(
      runControllerCommand("import-project", {
        downloadUrl: DOWNLOAD_URL,
        filename: "scene.vease",
      }),
    ).rejects.toThrow("refused");
    expect(projectsWhileImporting).toStrictEqual([undefined]);
    expect(store.current).toBeUndefined();
  });

  test("a cloud open still loading does not link after an import", async () => {
    const store = useCloudProjectStore();
    const linkSlowOpen = store.startLoad();

    await runControllerCommand("import-project", {
      downloadUrl: DOWNLOAD_URL,
      filename: "scene.vease",
    });
    linkSlowOpen(cloudProject("slow"));

    expect(store.current).toBeUndefined();
  });

  test("propagates an import failure", async () => {
    vi.mocked(importProject).mockRejectedValue(new Error("Uploaded file must be a .vease"));

    await expect(
      runControllerCommand("import-project", {
        downloadUrl: DOWNLOAD_URL,
        filename: "scene.vease",
      }),
    ).rejects.toThrow("Uploaded file must be a .vease");
  });
});
