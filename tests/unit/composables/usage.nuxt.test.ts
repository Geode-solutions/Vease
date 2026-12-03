// Third party imports
import { beforeEach, describe, expect, test, vi } from "vitest";
import { clearNuxtState, useRuntimeConfig } from "#imports";
import { consola } from "consola";
import { flushPromises } from "@vue/test-utils";
import { ref } from "vue";

// Local imports
import { Status } from "@ogw_front/utils/status";
import { appMode } from "@ogw_shared/app_mode";
import { setupActivePinia } from "@vease_tests/utils";
import { useAPIStore } from "@ogw_front/stores/api";
import { useAuth } from "@vease/composables/auth";
import { useInfraStore } from "@ogw_front/stores/infra";
import { useUsage } from "@vease/composables/usage";

vi.setConfig({ testTimeout: 10_000 });

vi.mock(import("@vease/composables/auth"), () => ({
  useAuth: vi.fn<typeof useAuth>(),
}));

const TOKEN = "id-token";

function mockUser(user: unknown): void {
  // oxlint-disable-next-line no-unsafe-type-assertion -- partial composable: the usage report only reads the user
  vi.mocked(useAuth).mockReturnValue({ user: ref(user) } as unknown as ReturnType<typeof useAuth>);
}

describe("the useUsage composable", () => {
  beforeEach(() => {
    setupActivePinia();
    clearNuxtState("usage_session_reported");
    mockUser({ getIdToken: vi.fn<() => Promise<string>>().mockResolvedValue(TOKEN) });
    useInfraStore().app_mode = appMode.DESKTOP;
  });

  test("reports the session once, when the app gets created", async () => {
    const infraStore = useInfraStore();
    infraStore.status = Status.NOT_CREATED;
    const requestSpy = vi.spyOn(useAPIStore(), "request").mockResolvedValue(undefined);

    useUsage();
    await flushPromises();

    expect(requestSpy).not.toHaveBeenCalled();

    infraStore.status = Status.CREATED;
    await flushPromises();
    infraStore.status = Status.NOT_CREATED;
    await flushPromises();
    infraStore.status = Status.CREATED;
    await flushPromises();

    expect(requestSpy).toHaveBeenCalledExactlyOnceWith(
      {
        // oxlint-disable-next-line no-unsafe-assignment -- expect.objectContaining() is typed as any by vitest
        schema: expect.objectContaining({ $id: "cloud_api/usage/session" }),
        params: {
          mode: appMode.DESKTOP,
          version: useRuntimeConfig().public.VERSION,
          platform: navigator.platform,
        },
        headers: { Authorization: `Bearer ${TOKEN}` },
      },
      { skip_feedback_error: true },
    );
  });

  test("does not report the same launch again from a second caller", async () => {
    useInfraStore().status = Status.CREATED;
    const requestSpy = vi.spyOn(useAPIStore(), "request").mockResolvedValue(undefined);

    useUsage();
    useUsage();
    await flushPromises();

    // oxlint-disable-next-line vitest/prefer-called-times -- shared config also enables the contradictory prefer-called-once
    expect(requestSpy).toHaveBeenCalledOnce();
  });

  test("does not report without a logged in user", async () => {
    mockUser(undefined);
    useInfraStore().status = Status.CREATED;
    const requestSpy = vi.spyOn(useAPIStore(), "request").mockResolvedValue(undefined);

    useUsage();
    await flushPromises();

    expect(requestSpy).not.toHaveBeenCalled();
  });

  test("logs a failed report without throwing", async () => {
    useInfraStore().status = Status.CREATED;
    const error = new Error("Cloud API unreachable");
    vi.spyOn(useAPIStore(), "request").mockRejectedValue(error);
    const consolaSpy = vi.spyOn(consola, "error").mockReturnValue(undefined);

    const { reportUsageSession } = useUsage();
    await flushPromises();

    await expect(reportUsageSession()).resolves.toBeUndefined();
    expect(consolaSpy).toHaveBeenCalledWith("[Usage] Failed to report the usage session:", error);
  });
});
