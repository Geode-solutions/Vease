import { HEADERS_BY_MODE, startInstance } from "@vease_tests/utils/instance_token_modes";
import { appServerHeaders, appServerUrl } from "@vease/utils/app_server_url";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { appMode } from "@ogw_shared/app_mode";
import { setupActivePinia } from "@vease_tests/utils";
import { useAppStore } from "@ogw_front/stores/app";

vi.setConfig({ testTimeout: 10_000 });

vi.mock(import("@ogw_front/stores/app"), () => ({
  useAppStore: vi.fn<typeof useAppStore>(),
}));

describe("the app server url", () => {
  test("prefixes the route with the app server of the session", () => {
    vi.mocked(useAppStore).mockReturnValue(
      // oxlint-disable-next-line no-unsafe-type-assertion -- established pattern for mocking partial stores
      { base_url: "https://session.a.run.app:443/server" } as unknown as ReturnType<
        typeof useAppStore
      >,
    );

    expect(appServerUrl("/api/llm/chat")).toBe("https://session.a.run.app:443/server/api/llm/chat");
  });
});

describe("the headers of the app server requests", () => {
  beforeEach(() => {
    setupActivePinia();
  });

  test.each(HEADERS_BY_MODE)("are $headers in $mode mode", ({ mode, headers }) => {
    startInstance(mode);

    expect(appServerHeaders()).toStrictEqual(headers);
  });

  test("keep the headers of the caller, its Authorization included", () => {
    startInstance(appMode.CLOUD);

    expect(appServerHeaders({ Accept: "text/event-stream" })).toStrictEqual({
      Accept: "text/event-stream",
      Authorization: "Bearer instance-token",
    });
    expect(appServerHeaders({ Authorization: "Bearer user-token" })).toStrictEqual({
      Authorization: "Bearer user-token",
    });
  });
});
