// Local imports
import { createMockEvent } from "@vease_tests/utils/server_utils";

type MockEvent = ReturnType<typeof createMockEvent>;

function uploadEvent(url: string, rawBody: Buffer): MockEvent {
  return createMockEvent({
    method: "POST",
    url,
    headers: { "content-type": "application/octet-stream" },
    rawBody,
  });
}

function downloadEvent(token: string): MockEvent {
  return createMockEvent({ url: `/api/controller/internal/files/download?token=${token}` });
}

function listEvent(): MockEvent {
  return createMockEvent({ method: "GET", url: "/api/controller/data/list" });
}

function detailsEvent(id: string): MockEvent {
  return createMockEvent({ method: "GET", url: `/api/controller/data/details?id=${id}` });
}

export { detailsEvent, downloadEvent, listEvent, uploadEvent };
