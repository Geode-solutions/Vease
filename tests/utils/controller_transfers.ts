// Third party imports
import { type Mock, vi } from "vitest";

// Local imports
import { importProject } from "@ogw_front/composables/project_manager";

type UploadFetch = Mock<(url: string, options: { method: string; body: Blob }) => Promise<unknown>>;

// The first upload sent to the app server, with its content read back. Requires the test file to mock $fetch with fetchMock
async function upload(
  fetchMock: UploadFetch,
): Promise<{ url: string; method: string; content: string }> {
  const [url = "", options] = fetchMock.mock.calls[0] ?? [];
  return {
    url,
    method: options?.method ?? "",
    content: (await options?.body.text()) ?? "",
  };
}

function screenshotRequest(request: Mock<(args: unknown) => Promise<unknown>>): unknown {
  const [firstRequest] = request.mock.calls[0] ?? [];
  return firstRequest;
}

// Requires the test file to vi.mock @ogw_front/composables/project_manager
function importedFile(): File {
  const [file] = vi.mocked(importProject).mock.calls[0] ?? [];
  if (file === undefined) {
    throw new Error("importProject was not called");
  }
  return file;
}

export { importedFile, screenshotRequest, upload };
