import { beforeEach, describe, expect, test, vi } from "vitest";
import { consola } from "consola";
import { downloadEvent } from "@vease_tests/utils/controller_route_events";
import { getResponseStatus } from "h3";
import handler from "@vease_server/api/controller/internal/files/download.get";
import { stageDownload } from "@vease_server/utils/file_transfer";

vi.setConfig({ testTimeout: 10_000 });

const NOT_FOUND = 404;

describe("the GET /api/controller/internal/files/download endpoint", () => {
  beforeEach(() => {
    vi.spyOn(consola, "error").mockReturnValue(undefined);
  });

  test("sends the staged bytes once", async () => {
    const data = Buffer.from("project-bytes");
    const token = stageDownload(data, "project.vease");
    const event = downloadEvent(token);

    await expect(handler(event)).resolves.toStrictEqual(data);
    expect(event.node.res.getHeader("content-type")).toBe("application/octet-stream");

    const replayed = downloadEvent(token);
    await handler(replayed);

    expect(getResponseStatus(replayed)).toBe(NOT_FOUND);
  });

  test("answers 404 to an unknown token", async () => {
    const event = downloadEvent("unknown");

    await expect(handler(event)).resolves.toMatchObject({ code: NOT_FOUND });
    expect(getResponseStatus(event)).toBe(NOT_FOUND);
  });
});
