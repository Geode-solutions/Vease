import {
  PROJECT,
  PROJECT_ID,
  UPLOAD,
  answer,
  answerJson,
  fetchMock,
  requests,
  startCloudProjects,
} from "@vease_tests/utils/cloud_projects_harness";
import { ProjectConflictError, useCloudProjects } from "@vease/composables/cloud_projects";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { mockAuthComposable } from "@vease_tests/utils/auth_composable_mock";
import { projectBlob } from "@vease/utils/project_blob";
import type { useAuth } from "@vease/composables/auth";
import { useFeedbackStore } from "@ogw_front/stores/feedback";

vi.setConfig({ testTimeout: 10_000 });

vi.mock(import("@vease/composables/auth"), () => ({
  useAuth: vi.fn<typeof useAuth>(),
}));

vi.mock(import("@vease/utils/project_blob"), () => ({
  projectBlob: vi.fn<typeof projectBlob>(),
}));

const MEMBER = { kind: "person", id: "reader@example.com", level: "reader" } as const;
// As a dialog holds it: the routes refuse any field they do not know
const HELD_MEMBER = { ...MEMBER, name: "Reader" };
const NOT_FOUND = 404;
const CONFLICT = 409;

function unchanged(): boolean {
  return true;
}

describe("the cloud projects requests", () => {
  beforeEach(() => {
    startCloudProjects();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  test.each([
    {
      name: "info",
      run: async (): Promise<unknown> => {
        const result = await useCloudProjects().info(PROJECT_ID);
        return result;
      },
      route: "info",
      body: { projectId: PROJECT_ID },
    },
    {
      name: "share",
      run: async (): Promise<unknown> => {
        const result = await useCloudProjects().share(PROJECT_ID, HELD_MEMBER);
        return result;
      },
      route: "share",
      body: { projectId: PROJECT_ID, ...MEMBER },
    },
    {
      name: "unshare",
      run: async (): Promise<unknown> => {
        const result = await useCloudProjects().unshare(PROJECT_ID, HELD_MEMBER);
        return result;
      },
      route: "unshare",
      body: { projectId: PROJECT_ID, kind: MEMBER.kind, id: MEMBER.id },
    },
    {
      name: "transfer",
      run: async (): Promise<unknown> => {
        const result = await useCloudProjects().transfer(PROJECT_ID, "new@example.com");
        return result;
      },
      route: "transfer",
      body: { projectId: PROJECT_ID, email: "new@example.com" },
    },
  ])("$name sends its params with the token and returns the project", async (command) => {
    answerJson({ project: PROJECT });

    await expect(command.run()).resolves.toStrictEqual(PROJECT);

    expect(requests()).toStrictEqual([
      {
        url: `https://api.test/cloud_api/projects/${command.route}`,
        method: "POST",
        authorization: "Bearer token-1",
        body: command.body,
      },
    ]);
  });

  test("lists the projects", async () => {
    answerJson({ projects: [PROJECT] });

    await expect(useCloudProjects().list()).resolves.toStrictEqual([PROJECT]);

    expect(requests()).toMatchObject([
      {
        url: "https://api.test/cloud_api/projects/list",
        method: "GET",
        authorization: "Bearer token-1",
      },
    ]);
  });

  test("removes a project", async () => {
    answerJson({});

    await expect(useCloudProjects().remove(PROJECT_ID)).resolves.toBeUndefined();

    expect(requests()).toMatchObject([
      { url: "https://api.test/cloud_api/projects/delete", body: { projectId: PROJECT_ID } },
    ]);
  });

  test("rejects when signed out, without any request", async () => {
    mockAuthComposable(false);

    await expect(useCloudProjects().list()).rejects.toThrow("Sign in to use your cloud projects");
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("the cloud projects failures", () => {
  beforeEach(() => {
    startCloudProjects();
    vi.mocked(projectBlob).mockResolvedValue(new Blob(["project"]));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  test("rejects with the description and status of the API, without feedback", async () => {
    answerJson({ code: NOT_FOUND, name: "Not Found", description: "Project not found" }, NOT_FOUND);

    await expect(useCloudProjects().info(PROJECT_ID)).rejects.toMatchObject({
      message: "Project not found",
      status: NOT_FOUND,
    });
    expect(useFeedbackStore().feedbacks).toStrictEqual([]);
  });

  test("rejects with a plain sentence when the API cannot be reached", async () => {
    fetchMock.mockRejectedValue(new TypeError("fetch failed"));

    await expect(useCloudProjects().info(PROJECT_ID)).rejects.toMatchObject({
      message: "Could not reach the cloud projects service",
      status: undefined,
    });
    expect(useFeedbackStore().feedbacks).toStrictEqual([]);
  });

  test("rejects a save on an outdated version with a conflict, without feedback", async () => {
    const description = "This project was changed since you opened it";
    answerJson(UPLOAD);
    answer(new Response(""));
    answerJson({ code: CONFLICT, name: "Conflict", description }, CONFLICT);

    const failure = useCloudProjects().save(PROJECT_ID, 1, unchanged);

    await expect(failure).rejects.toThrow(ProjectConflictError);
    await expect(failure).rejects.toMatchObject({ message: description, status: CONFLICT });
    expect(useFeedbackStore().feedbacks).toStrictEqual([]);
  });
});
