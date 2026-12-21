import { FakeEventSource, latest } from "@vease_tests/utils/controller_client_harness";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { connectControllerClient, controllerHandlers } from "@vease/utils/controller/index";
import { createError, readBody } from "h3";
import { appServerUrl } from "@vease/utils/app_server_url";
import { registerEndpoint } from "@nuxt/test-utils/runtime";

vi.setConfig({ testTimeout: 10_000 });

// RegisterEndpoint only serves relative URLs: the reply keeps its route, the stream gets the cloud app server
vi.mock(import("@vease/utils/app_server_url"), () => ({
  appServerUrl: vi.fn<(route: string) => string>(),
}));

const APP_BASE_URL = "https://session.a.run.app:443/server";
const FIRST_RETRY_MS = 1000;
const SECOND_RETRY_MS = 2000;
const MAX_RETRY_MS = 5000;

describe("controller client", () => {
  let failNextReply = false;
  const replyMock = vi.fn<(body: unknown) => void>();

  registerEndpoint("/api/controller/internal/commands/reply", {
    method: "POST",
    handler: async (event) => {
      if (failNextReply) {
        failNextReply = false;
        throw createError({ statusCode: 500 });
      }
      replyMock(await readBody(event));
      return {};
    },
  });

  beforeEach(() => {
    replyMock.mockReset();
    failNextReply = false;
    vi.mocked(appServerUrl).mockImplementation((route) => route);
  });

  afterEach(() => {
    vi.useRealTimers();
    for (const name of Object.keys(controllerHandlers)) {
      Reflect.deleteProperty(controllerHandlers, name);
    }
  });

  describe("the command stream", () => {
    beforeEach(() => {
      vi.useFakeTimers();
      FakeEventSource.instances.length = 0;
      vi.stubGlobal("EventSource", FakeEventSource);
      vi.mocked(appServerUrl).mockImplementation((route) => `${APP_BASE_URL}${route}`);
    });

    afterEach(() => {
      vi.unstubAllGlobals();
      vi.useRealTimers();
    });

    test("lets the browser retry a stream still connecting", async () => {
      connectControllerClient();
      latest().fail(FakeEventSource.CONNECTING);
      await vi.advanceTimersByTimeAsync(MAX_RETRY_MS);

      expect(FakeEventSource.instances).toHaveLength(1);
    });

    test("reopens a closed stream with a growing delay, capped", async () => {
      connectControllerClient();
      const delays = [FIRST_RETRY_MS, SECOND_RETRY_MS, MAX_RETRY_MS, MAX_RETRY_MS];
      for (const [attempt, delay] of delays.entries()) {
        latest().fail(FakeEventSource.CLOSED);
        // oxlint-disable-next-line eslint/no-await-in-loop -- each retry is scheduled after the previous failure
        await vi.advanceTimersByTimeAsync(delay - 1);

        expect(FakeEventSource.instances).toHaveLength(attempt + 1);

        // oxlint-disable-next-line eslint/no-await-in-loop -- each retry is scheduled after the previous failure
        await vi.advanceTimersByTimeAsync(1);

        expect(FakeEventSource.instances).toHaveLength(attempt + 2);
      }
    });

    test("restarts from the shortest delay once a stream opened", async () => {
      connectControllerClient();
      latest().fail(FakeEventSource.CLOSED);
      await vi.advanceTimersByTimeAsync(FIRST_RETRY_MS);
      latest().fail(FakeEventSource.CLOSED);
      await vi.advanceTimersByTimeAsync(SECOND_RETRY_MS);
      latest().dispatchEvent(new Event("open"));
      latest().fail(FakeEventSource.CLOSED);
      await vi.advanceTimersByTimeAsync(FIRST_RETRY_MS);

      expect(FakeEventSource.instances).toHaveLength(4);
      expect(latest().url).toBe(`${APP_BASE_URL}/api/controller/internal/commands/stream`);
    });
  });
});
