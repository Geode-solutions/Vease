import { HEADERS_BY_MODE, startInstance } from "@vease_tests/utils/instance_token_modes";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { screenshotRequest, upload } from "@vease_tests/utils/controller_handler_calls";
import back_schemas from "@geode/opengeodeweb-back/opengeodeweb_back_typed_schemas.js";
import { fetchRaw } from "@ogw_shared/utils/fetch_raw";
import fileDownload from "js-file-download";
import { getBackStore } from "@vease/utils/external_stores";
import { mockNuxtImport } from "@nuxt/test-utils/runtime";
import { openViewer } from "@vease_tests/unit/utils/controller/handlers/open_viewer";
import { runControllerCommand } from "@vease_tests/utils/controller_command";
import { setupActivePinia } from "@vease_tests/utils";
import { useAppStore } from "@ogw_front/stores/app";
import { useInfraStore } from "@ogw_front/stores/infra";
import { useViewerStore } from "@ogw_front/stores/viewer";
import viewer_schemas from "@geode/opengeodeweb-viewer/opengeodeweb_viewer_typed_schemas.js";

vi.setConfig({ testTimeout: 10_000 });

const { fetchMock } = vi.hoisted(() => ({
  fetchMock:
    vi.fn<
      (
        url: string,
        options: { method: string; body: Blob; headers: Record<string, string> },
      ) => Promise<unknown>
    >(),
}));

mockNuxtImport("$fetch", () => fetchMock);

vi.mock(import("@ogw_front/stores/viewer"), () => ({
  useViewerStore: vi.fn<typeof useViewerStore>(),
}));

vi.mock(import("@ogw_front/stores/app"), () => ({
  useAppStore: vi.fn<typeof useAppStore>(),
}));

vi.mock(import("@vease/utils/external_stores"), () => ({
  getBackStore: vi.fn<typeof getBackStore>(),
}));

vi.mock(import("@ogw_shared/utils/fetch_raw"), () => ({
  fetchRaw: vi.fn<typeof fetchRaw>(),
}));

vi.mock(import("js-file-download"), () => ({
  default: vi.fn<typeof fileDownload>(),
}));

const UPLOAD_URL = "/api/controller/internal/files/upload?token=export-token";
const SCREENSHOT_CONTENT = "\u0089PNG screenshot";
const PROJECT_CONTENT = "PK\u0003\u0004project";
const SNAPSHOT = { treeview: {} };
const BACK_URL = "http://back.test";
const APP_BASE_URL = "https://session.a.run.app:443/server";

const viewerStore = { request: vi.fn<(args: unknown) => Promise<unknown>>() };
const appStore = { base_url: APP_BASE_URL, exportStores: vi.fn<() => Promise<unknown>>() };

describe("the export controller handlers", () => {
  beforeEach(() => {
    setupActivePinia();
    fetchMock.mockResolvedValue({ statusCode: 200, response: {} });
    openViewer();
    /* oxlint-disable no-unsafe-type-assertion -- established pattern for mocking partial stores */
    vi.mocked(useViewerStore).mockReturnValue(
      viewerStore as unknown as ReturnType<typeof useViewerStore>,
    );
    vi.mocked(useAppStore).mockReturnValue(appStore as unknown as ReturnType<typeof useAppStore>);
    vi.mocked(getBackStore).mockReturnValue({
      $id: "back",
      base_url: BACK_URL,
    } as unknown as ReturnType<typeof getBackStore>);
    /* oxlint-enable no-unsafe-type-assertion */
    viewerStore.request.mockResolvedValue({ blob: new Blob([SCREENSHOT_CONTENT]) });
    appStore.exportStores.mockResolvedValue(SNAPSHOT);
    vi.mocked(fetchRaw).mockResolvedValue(new Blob([PROJECT_CONTENT]));
  });

  test("uploads the screenshot blob", async () => {
    await expect(
      runControllerCommand("export-screenshot", {
        format: "png",
        includeBackground: false,
        uploadUrl: UPLOAD_URL,
      }),
    ).resolves.toStrictEqual({});

    expect(viewerStore.request).toHaveBeenCalledWith({
      schema: viewer_schemas.opengeodeweb_viewer.viewer.take_screenshot,
      params: {
        viewer_id: "viewer_1",
        filename: "controller_screenshot",
        output_extension: "png",
        include_background: false,
      },
    });
    await expect(upload(fetchMock)).resolves.toStrictEqual({
      url: `${APP_BASE_URL}${UPLOAD_URL}`,
      method: "POST",
      content: SCREENSHOT_CONTENT,
    });
  });

  test("keeps the background by default", async () => {
    await runControllerCommand("export-screenshot", { format: "png", uploadUrl: UPLOAD_URL });

    expect(screenshotRequest(viewerStore.request)).toMatchObject({
      params: { include_background: true },
    });
  });

  test("forces the background for jpg", async () => {
    await runControllerCommand("export-screenshot", {
      format: "jpg",
      includeBackground: false,
      uploadUrl: UPLOAD_URL,
    });

    expect(screenshotRequest(viewerStore.request)).toMatchObject({
      params: { output_extension: "jpg", include_background: true },
    });
  });

  test("uploads the project archive without downloading it", async () => {
    const schema = back_schemas.opengeodeweb_back.export_project;

    await expect(
      runControllerCommand("export-project", { uploadUrl: UPLOAD_URL }),
    ).resolves.toStrictEqual({});

    expect(fetchRaw).toHaveBeenCalledWith({
      route: schema.$id,
      params: { snapshot: SNAPSHOT, filename: "project.vease" },
      method: schema.methods[0],
      baseURL: BACK_URL,
      headers: {},
    });
    await expect(upload(fetchMock)).resolves.toStrictEqual({
      url: `${APP_BASE_URL}${UPLOAD_URL}`,
      method: "POST",
      content: PROJECT_CONTENT,
    });
    expect(fileDownload).not.toHaveBeenCalled();
    expect(viewerStore.request).not.toHaveBeenCalled();
  });

  test("sends the instance token with the project export", async () => {
    useInfraStore().set_microservices_token("instance-token");

    await runControllerCommand("export-project", { uploadUrl: UPLOAD_URL });

    expect(fetchRaw).toHaveBeenCalledWith(
      expect.objectContaining({ headers: { Authorization: "Bearer instance-token" } }),
    );
  });

  test.each(HEADERS_BY_MODE)(
    "uploads the files with the headers $headers in $mode mode",
    async ({ mode, headers }) => {
      startInstance(mode);

      await runControllerCommand("export-screenshot", { format: "png", uploadUrl: UPLOAD_URL });
      await runControllerCommand("export-project", { uploadUrl: UPLOAD_URL });

      expect(fetchMock.mock.calls.map(([, options]) => options.headers)).toStrictEqual([
        headers,
        headers,
      ]);
    },
  );

  test("rejects an unexpected project archive", async () => {
    vi.mocked(fetchRaw).mockResolvedValue({ unexpected: true });

    await expect(runControllerCommand("export-project", { uploadUrl: UPLOAD_URL })).rejects.toThrow(
      "Unexpected export_project response type",
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
