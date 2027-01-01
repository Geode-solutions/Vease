// Third party imports
import { vi } from "vitest";

// Local imports
import { mockAuthComposable } from "@vease_tests/utils/auth_composable_mock";
import { setupActivePinia } from "@vease_tests/utils";
import { useAPIStore } from "@ogw_front/stores/api";

const PROJECT_ID = "abcdefghij0123456789";
const PROJECT = {
  id: PROJECT_ID,
  name: "Model",
  ownerEmail: "owner@example.com",
  shareableCompany: "example.com",
  version: 2,
  size: 4,
  updatedAt: "2026-12-28T10:00:00.000Z",
  updatedByEmail: "owner@example.com",
  level: "owner",
  via: "owner",
  members: [],
} as const;
const SIGNED_UPLOAD_URL = "https://storage.test/upload?signature=secret";
const UPLOAD = { url: SIGNED_UPLOAD_URL, uploadId: "upload-1", contentLengthRange: "0,209715200" };

// The network: the API store and the signed URLs both end up here
const fetchMock = vi.fn<typeof fetch>();

function answer(response: Response): void {
  fetchMock.mockResolvedValueOnce(response);
}

function answerJson(body: unknown, status?: number): void {
  answer(Response.json(body, { status }));
}

// The environment's File only reads its own Blob, not the one of a fetch Response
function answerFile(content: string): void {
  const response = new Response(content);
  vi.spyOn(response, "blob").mockResolvedValue(new Blob([content]));
  answer(response);
}

interface SentRequest {
  url: string;
  method: string;
  authorization: string | undefined;
  body: unknown;
}

function sentBody(body: unknown): unknown {
  if (typeof body !== "string") {
    return body ?? undefined;
  }
  const parsed: unknown = JSON.parse(body);
  return parsed;
}

function requests(): SentRequest[] {
  return fetchMock.mock.calls.map(([url, options]) => ({
    url: typeof url === "string" ? url : "",
    method: (options?.method ?? "GET").toUpperCase(),
    authorization: new Headers(options?.headers).get("Authorization") ?? undefined,
    body: sentBody(options?.body),
  }));
}

// A signed in user, whose token is new at each read
function startCloudProjects(): void {
  setupActivePinia();
  useAPIStore().base_url = "https://api.test";
  let reads = 0;
  mockAuthComposable(true, {
    getIdToken: vi.fn<() => Promise<string>>().mockImplementation(async () => {
      reads += 1;
      await Promise.resolve();
      return `token-${reads}`;
    }),
  });
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
}

export {
  PROJECT,
  PROJECT_ID,
  SIGNED_UPLOAD_URL,
  UPLOAD,
  answer,
  answerFile,
  answerJson,
  fetchMock,
  requests,
  startCloudProjects,
};
