// Third party imports
import type { Mock } from "vitest";

interface ViewerRequest {
  schema: { rpc?: string };
  params: { camera_options?: unknown };
}

interface Upload {
  url: string;
  method: string;
  content: string;
}

// The camera options sent to the remote viewer by every update_camera request
function sentCameras(request: Mock<(args: ViewerRequest) => Promise<unknown>>): unknown[] {
  return request.mock.calls
    .filter(([{ schema }]) => schema.rpc === "update_camera")
    .map(([{ params }]) => params.camera_options);
}

// The first file uploaded through $fetch
async function upload(
  fetchMock: Mock<
    (
      url: string,
      options: { method: string; body: Blob; headers: Record<string, string> },
    ) => Promise<unknown>
  >,
): Promise<Upload> {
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

export { screenshotRequest, sentCameras, upload };
export type { ViewerRequest };
