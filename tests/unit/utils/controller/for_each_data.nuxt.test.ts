import { describe, expect, test, vi } from "vitest";
import { ControllerError } from "@vease/utils/controller/errors";
import { fetchErrorOf } from "@vease_tests/utils/fetch_error";
import { forEachData } from "@vease/utils/controller/for_each_data";
import { rejectionOf } from "@vease_tests/utils/promise_harness";

vi.setConfig({ testTimeout: 10_000 });

const BAD_REQUEST = 400;
const NOT_FOUND = 404;
const INTERNAL_SERVER_ERROR = 500;
const IDS = ["mesh-1", "mesh-2"];
const VIEWER_ERROR = {
  code: -32_603,
  message: "Exception raised",
  data: { exception: "ValueError('No mesh')" },
};

// The error of forEachData when each data fails with its own error
async function failureOf(...errors: unknown[]): Promise<unknown> {
  const apply = vi.fn<() => Promise<never>>();
  for (const error of errors) {
    apply.mockRejectedValueOnce(error);
  }
  const failure = await rejectionOf(forEachData(IDS, apply));
  return failure;
}

describe("forEachData()", () => {
  test("keeps the status shared by every failure, named as the first one", async () => {
    const error = await failureOf(
      await fetchErrorOf({ code: NOT_FOUND, name: "Not Found", description: "No mesh-1" }),
      await fetchErrorOf({ code: NOT_FOUND, name: "NOT FOUND", description: "No mesh-2" }),
    );

    expect(error).toBeInstanceOf(ControllerError);
    expect(error).toMatchObject({
      message: "No mesh-1; No mesh-2",
      code: NOT_FOUND,
      errorName: "Not Found",
    });
  });

  test("answers 400 when every data is refused, for different reasons", async () => {
    const error = await failureOf(
      await fetchErrorOf({ code: NOT_FOUND, name: "Not Found", description: "No mesh-1" }),
      await fetchErrorOf({ code: BAD_REQUEST, name: "Bad Request", description: "Bad mesh-2" }),
    );

    expect(error).toBeInstanceOf(ControllerError);
    expect(error).toMatchObject({
      message: "No mesh-1; Bad mesh-2",
      code: BAD_REQUEST,
      errorName: "Bad Request",
    });
  });

  test.each([
    { title: "no failure has an HTTP status", first: VIEWER_ERROR, message: "No mesh" },
    {
      title: "only some data are refused",
      first: new ControllerError("Bad mesh-1"),
      message: "Bad mesh-1; No mesh",
    },
  ])("answers 500 when $title", async ({ first, message }) => {
    const error = await failureOf(first, VIEWER_ERROR);

    expect(error).toMatchObject({
      message,
      code: INTERNAL_SERVER_ERROR,
      errorName: "Internal Server Error",
    });
  });
});
