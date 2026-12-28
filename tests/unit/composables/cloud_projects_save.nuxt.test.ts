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
import { mockAuthComposable } from "@vease_tests/utils/auth_composable_mock";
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

function unchanged(): boolean {
  return true;
}

function changed(): boolean {
  return false;
}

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
        const result = await useCloudProjects().create("My / project", unchanged);
        return result;
      },
      body: { name: "My / project", uploadId: UPLOAD.uploadId },
    },
    {
      name: "save",
      run: async (): Promise<unknown> => {
        const result = await useCloudProjects().save(PROJECT_ID, 3, unchanged);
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

    await expect(useCloudProjects().create("Big", unchanged)).rejects.toThrow(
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

    await expect(useCloudProjects().create("Big", unchanged)).resolves.toStrictEqual(PROJECT);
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

    await expect(useCloudProjects().create("Name", unchanged)).rejects.toThrow(
      /^The project could not be uploaded$/u,
    );
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

const SAVES = [
  {
    name: "create",
    run: async (isDataUnchanged: () => boolean): Promise<unknown> => {
      const result = await useCloudProjects().create("Name", isDataUnchanged);
      return result;
    },
  },
  {
    name: "save",
    run: async (isDataUnchanged: () => boolean): Promise<unknown> => {
      const result = await useCloudProjects().save(PROJECT_ID, 3, isDataUnchanged);
      return result;
    },
  },
];

describe.each(SAVES)("giving up a $name before any request", ({ run }) => {
  beforeEach(() => {
    startCloudProjects();
    vi.mocked(projectBlob).mockReset();
    vi.mocked(projectBlob).mockResolvedValue(new Blob(["project"]));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  test("when the open data changed during the export", async () => {
    await expect(run(changed)).rejects.toThrow(
      /^The open project changed while it was being saved\. Save it again\.$/u,
    );
    expect(projectBlob).toHaveBeenCalledExactlyOnceWith();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test("when signed out, without exporting", async () => {
    mockAuthComposable(false);

    await expect(run(unchanged)).rejects.toThrow("Sign in to use your cloud projects");
    expect(projectBlob).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test("when the export fails, with a plain sentence", async () => {
    vi.mocked(projectBlob).mockRejectedValue(new Error("[POST] http://127.0.0.1:5000: 500"));

    await expect(run(unchanged)).rejects.toThrow(/^The project could not be exported$/u);
    expect(fetchMock).not.toHaveBeenCalled();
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
