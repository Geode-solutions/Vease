// Third party imports
import { createFetch } from "ofetch";
import { vi } from "vitest";

// Local imports
import type { ErrorResponse } from "@geode/opengeodeweb-back/opengeodeweb_back_typed_schemas.js";
import { rejectionOf } from "@vease_tests/utils/promise_harness";

// The error $fetch throws when a microservice answers this error response
async function fetchErrorOf(body: ErrorResponse): Promise<unknown> {
  const fetch = vi.fn<typeof globalThis.fetch>();
  fetch.mockResolvedValue(Response.json(body, { status: body.code, statusText: body.name }));
  const error = await rejectionOf(
    createFetch({ fetch })("http://localhost:5000/save_viewable_file", { method: "POST" }),
  );
  return error;
}

export { fetchErrorOf };
