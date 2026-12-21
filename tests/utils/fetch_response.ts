// Third party imports
import type { Mock } from "vitest";

const HTTP_OK = 200;
const HTTP_BAD_REQUEST = 400;

// A fetch Response whose json() is given by the test
function fakeFetchResponse(
  options: Pick<Response, "ok"> & { statusText?: string; json: () => Promise<unknown> },
): Response {
  const response = new Response(undefined, {
    status: options.ok ? HTTP_OK : HTTP_BAD_REQUEST,
    statusText: options.statusText,
  });
  return Object.assign(response, { json: options.json });
}

// The abort signal of the last request of a fetch mock
function fetchSignal(fetchMock: Mock<typeof fetch>): AbortSignal {
  const signal = fetchMock.mock.lastCall?.[1]?.signal;
  if (!signal) {
    throw new Error("The last request has no abort signal");
  }
  return signal;
}

export { fakeFetchResponse, fetchSignal };
