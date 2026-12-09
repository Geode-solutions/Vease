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

export { fakeFetchResponse };
