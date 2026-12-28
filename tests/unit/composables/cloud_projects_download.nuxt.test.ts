import {
  PROJECT,
  PROJECT_ID,
  answer,
  answerFile,
  answerJson,
  fetchMock,
  requests,
  startCloudProjects,
} from "@vease_tests/utils/cloud_projects_harness";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { useAuth } from "@vease/composables/auth";
import { useCloudProjects } from "@vease/composables/cloud_projects";

vi.setConfig({ testTimeout: 10_000 });

vi.mock(import("@vease/composables/auth"), () => ({
  useAuth: vi.fn<typeof useAuth>(),
}));

const FIRST_URL = "https://storage.test/first?signature=secret";
const SECOND_URL = "https://storage.test/second?signature=secret";
const REPLACED = { ...PROJECT, name: "Renamed", version: 3 };
const DOWNLOAD_API = "https://api.test/cloud_api/projects/download";

describe("downloading a cloud project", () => {
  beforeEach(() => {
    startCloudProjects();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  test("fetches the file without the token and names it after the project", async () => {
    answerJson({ url: FIRST_URL, project: PROJECT });
    answerFile("content");

    const { file, project } = await useCloudProjects().download(PROJECT_ID);

    expect(project).toStrictEqual(PROJECT);
    expect(file.name).toBe(`${PROJECT.name}.vease`);
    await expect(file.text()).resolves.toBe("content");
    expect(requests()).toStrictEqual([
      {
        url: DOWNLOAD_API,
        method: "POST",
        authorization: "Bearer token-1",
        body: { projectId: PROJECT_ID },
      },
      { url: FIRST_URL, method: "GET", authorization: undefined, body: undefined },
    ]);
  });

  test("asks for a new URL once when the file was replaced, and returns its project", async () => {
    answerJson({ url: FIRST_URL, project: PROJECT });
    answer(new Response("", { status: 404 }));
    answerJson({ url: SECOND_URL, project: REPLACED });
    answerFile("replaced");

    const { file, project } = await useCloudProjects().download(PROJECT_ID);

    expect(project).toStrictEqual(REPLACED);
    expect(file.name).toBe("Renamed.vease");
    await expect(file.text()).resolves.toBe("replaced");
    expect(requests().map(({ url }) => url)).toStrictEqual([
      DOWNLOAD_API,
      FIRST_URL,
      DOWNLOAD_API,
      SECOND_URL,
    ]);
  });

  test("rejects when the new URL answers 404 too", async () => {
    answerJson({ url: FIRST_URL, project: PROJECT });
    answer(new Response("", { status: 404 }));
    answerJson({ url: SECOND_URL, project: REPLACED });
    answer(new Response("", { status: 404 }));

    await expect(useCloudProjects().download(PROJECT_ID)).rejects.toThrow(
      /^The project could not be downloaded$/u,
    );
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  test("does not ask again for another storage error", async () => {
    answerJson({ url: FIRST_URL, project: PROJECT });
    answer(new Response("", { status: 403 }));

    await expect(useCloudProjects().download(PROJECT_ID)).rejects.toThrow(
      /^The project could not be downloaded$/u,
    );
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  test("rejects with a plain sentence when the storage cannot be reached", async () => {
    answerJson({ url: FIRST_URL, project: PROJECT });
    fetchMock.mockRejectedValueOnce(new TypeError(`failed: ${FIRST_URL}`));

    await expect(useCloudProjects().download(PROJECT_ID)).rejects.toThrow(
      /^The project could not be downloaded$/u,
    );
  });
});
