import {
  PROJECT,
  PROJECT_ID,
  SIGNED_UPLOAD_URL,
  UPLOAD,
  answer,
  answerJson,
  fetchMock,
  requests,
  startCloudProjects,
} from "@vease_tests/utils/cloud_projects_harness";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { MAX_PROJECT_BYTES } from "@vease/utils/cloud_project_files";
import { appMode } from "@ogw_shared/app_mode";
import { projectBlob } from "@vease/utils/project_blob";
import type { useAuth } from "@vease/composables/auth";
import { useCloudProjects } from "@vease/composables/cloud_projects";
import { useInfraStore } from "@ogw_front/stores/infra";

vi.setConfig({ testTimeout: 10_000 });

vi.mock(import("@vease/composables/auth"), () => ({
  useAuth: vi.fn<typeof useAuth>(),
}));

vi.mock(import("@vease/utils/project_blob"), () => ({
  projectBlob: vi.fn<typeof projectBlob>(),
}));

const SIZE_LIMIT = 209_715_200;

function blobOfSize(size: number): Blob {
  return Object.defineProperty(new Blob([]), "size", { value: size });
}

describe("saving a project to the cloud", () => {
  beforeEach(() => {
    startCloudProjects();
    vi.mocked(projectBlob).mockResolvedValue(new Blob(["PK\u0003\u0004project"]));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  test.each([
    {
      name: "create",
      run: async (): Promise<unknown> => {
        const result = await useCloudProjects().create("My / project");
        return result;
      },
      body: { name: "My / project", uploadId: UPLOAD.uploadId },
    },
    {
      name: "save",
      run: async (): Promise<unknown> => {
        const result = await useCloudProjects().save(PROJECT_ID, 3);
        return result;
      },
      body: { projectId: PROJECT_ID, baseVersion: 3, uploadId: UPLOAD.uploadId },
    },
  ])("$name uploads the export to the signed URL first", async ({ name, run, body }) => {
    answerJson(UPLOAD);
    answer(new Response(""));
    answerJson({ project: PROJECT });

    await expect(run()).resolves.toStrictEqual(PROJECT);

    expect(requests()).toStrictEqual([
      {
        url: "https://api.test/cloud_api/projects/upload",
        method: "POST",
        authorization: "Bearer token-1",
        body: undefined,
      },
      // oxlint-disable-next-line no-unsafe-assignment -- expect.any() is typed as any by vitest
      { url: SIGNED_UPLOAD_URL, method: "PUT", authorization: undefined, body: expect.any(Blob) },
      {
        url: `https://api.test/cloud_api/projects/${name}`,
        method: "POST",
        authorization: "Bearer token-2",
        body,
      },
    ]);
    const put = fetchMock.mock.calls[1]?.[1];
    expect([...new Headers(put?.headers)]).toStrictEqual([
      ["x-goog-content-length-range", UPLOAD.contentLengthRange],
    ]);
  });

  test("refuses a project over 200 MiB before any request", async () => {
    vi.mocked(projectBlob).mockResolvedValue(blobOfSize(MAX_PROJECT_BYTES + 1));

    await expect(useCloudProjects().create("Big")).rejects.toThrow(
      "This project is larger than 200 MB",
    );
    expect(MAX_PROJECT_BYTES).toBe(SIZE_LIMIT);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test("accepts a project of exactly 200 MiB", async () => {
    vi.mocked(projectBlob).mockResolvedValue(blobOfSize(MAX_PROJECT_BYTES));
    answerJson(UPLOAD);
    answer(new Response(""));
    answerJson({ project: PROJECT });

    await expect(useCloudProjects().create("Big")).resolves.toStrictEqual(PROJECT);
  });

  test.each([
    {
      name: "the storage refuses the file",
      arrange: (): void => {
        answer(new Response("", { status: 400 }));
      },
    },
    {
      name: "the storage cannot be reached",
      arrange: (): void => {
        fetchMock.mockRejectedValueOnce(new TypeError(`failed: ${SIGNED_UPLOAD_URL}`));
      },
    },
  ])("rejects with a plain sentence when $name", async ({ arrange }) => {
    answerJson(UPLOAD);
    arrange();

    await expect(useCloudProjects().create("Name")).rejects.toThrow(
      /^The project could not be uploaded$/u,
    );
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

describe("the link to a cloud project", () => {
  beforeEach(() => {
    startCloudProjects();
  });

  test("opens the current web app", () => {
    expect(useCloudProjects().link("a b&c")).toBe(`${location.origin}/?project=a%20b%26c`);
  });

  test("opens the public web app from the desktop app", () => {
    useInfraStore().app_mode = appMode.DESKTOP;

    expect(useCloudProjects().link(PROJECT_ID)).toBe(
      `https://vease.geode-solutions.com/?project=${PROJECT_ID}`,
    );
  });
});
