// Third party imports
import { vi } from "vitest";

// A fetch that answers every request with this status
function statusFetch(status: number): typeof fetch {
  return vi.fn<typeof fetch>().mockResolvedValue(new Response(undefined, { status }));
}

// A fetch that answers nothing, like a server that hangs, until the signal aborts the request
function hangingFetch(): typeof fetch {
  return vi.fn<typeof fetch>(async (_input, init) => {
    const { promise, reject } = Promise.withResolvers<Response>();
    init?.signal?.addEventListener("abort", () => {
      reject(new Error("The request was aborted"));
    });
    const response = await promise;
    return response;
  });
}

export { hangingFetch, statusFetch };
