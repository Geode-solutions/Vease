// Local imports
import { createMockEvent } from "@vease_tests/utils/server_utils";

function downloadEvent(token: string): ReturnType<typeof createMockEvent> {
  return createMockEvent({ url: `/api/controller/files/download?token=${token}` });
}

function uploadEvent(url: string, rawBody: Buffer): ReturnType<typeof createMockEvent> {
  return createMockEvent({
    method: "POST",
    url,
    headers: { "content-type": "application/octet-stream" },
    rawBody,
  });
}

function detailsEvent(id: string): ReturnType<typeof createMockEvent> {
  return createMockEvent({ method: "GET", url: `/api/controller/data/details?id=${id}` });
}

function listEvent(): ReturnType<typeof createMockEvent> {
  return createMockEvent({ method: "GET", url: "/api/controller/data/list" });
}

export { detailsEvent, downloadEvent, listEvent, uploadEvent };
