// Third party imports
import { beforeEach, describe, expect, test, vi } from "vitest";
import { clearNuxtState, useRuntimeConfig } from "#imports";
import { computed, ref } from "vue";
import { consola } from "consola";
import { flushPromises } from "@vue/test-utils";

// Local imports
import { Status } from "@ogw_front/utils/status";
import { appMode } from "@ogw_shared/app_mode";
import { fetchSchema } from "@ogw_shared/utils/fetch_schema";
import { setupActivePinia } from "@vease_tests/utils";
import { useActivityStore } from "@ogw_front/stores/activity";
import { useAuth } from "@vease/composables/auth";
import { useInfraStore } from "@ogw_front/stores/infra";
import { useUsage } from "@vease/composables/usage";

vi.setConfig({ testTimeout: 10_000 });

vi.mock(import("@vease/composables/auth"), () => ({
  useAuth: vi.fn<typeof useAuth>(),
}));

vi.mock(import("@ogw_shared/utils/fetch_schema"), () => ({
  fetchSchema: vi.fn<typeof fetchSchema>(),
}));

const TOKEN = "id-token";

function mockUser(user: unknown, authenticated = Boolean(user)): void {
  const userRef = ref(user);
  /* oxlint-disable no-unsafe-type-assertion -- partial composable: the usage report only reads user and isUserAuthenticated */
  const authMock = {
    user: userRef,
    isUserAuthenticated: computed(() => authenticated && Boolean(userRef.value)),
  } as unknown as ReturnType<typeof useAuth>;
  /* oxlint-enable no-unsafe-type-assertion */
  vi.mocked(useAuth).mockReturnValue(authMock);
}

describe("the useUsage composable", () => {
  beforeEach(() => {
    setupActivePinia();
    clearNuxtState("usage_session_reported");
    vi.mocked(fetchSchema).mockReset().mockResolvedValue(undefined);
    mockUser({ getIdToken: vi.fn<() => Promise<string>>().mockResolvedValue(TOKEN) });
    useInfraStore().app_mode = appMode.DESKTOP;
  });

  test("reports the session once, when the app gets created", async () => {
    vi.spyOn(navigator, "platform", "get").mockReturnValue("Linux x86_64");
    const infraStore = useInfraStore();
    infraStore.status = Status.NOT_CREATED;

    useUsage();
    await flushPromises();

    expect(fetchSchema).not.toHaveBeenCalled();

    infraStore.status = Status.CREATED;
    await flushPromises();
    infraStore.status = Status.NOT_CREATED;
    await flushPromises();
    infraStore.status = Status.CREATED;
    await flushPromises();

    expect(fetchSchema).toHaveBeenCalledExactlyOnceWith({
      // oxlint-disable-next-line no-unsafe-assignment -- expect.objectContaining() is typed as any by vitest
      schema: expect.objectContaining({ $id: "cloud_api/usage/session" }),
      params: {
        mode: appMode.DESKTOP,
        version: useRuntimeConfig().public.VERSION,
        platform: "Linux x86_64",
      },
      baseURL: useRuntimeConfig().public.CLOUD_API_URL,
      headers: { Authorization: `Bearer ${TOKEN}` },
    });
  });

  test("falls back to unknown when navigator.platform is empty", async () => {
    vi.spyOn(navigator, "platform", "get").mockReturnValue("   ");
    useInfraStore().status = Status.CREATED;

    useUsage();
    await flushPromises();

    expect(fetchSchema).toHaveBeenCalledWith(
      expect.objectContaining({
        // oxlint-disable-next-line no-unsafe-assignment -- expect.objectContaining() is typed as any by vitest
        params: expect.objectContaining({ platform: "unknown" }),
      }),
    );
  });

  test("does not report the same launch again from a second caller", async () => {
    useInfraStore().status = Status.CREATED;

    useUsage();
    useUsage();
    await flushPromises();

    // oxlint-disable-next-line vitest/prefer-called-times -- shared config also enables the contradictory prefer-called-once
    expect(fetchSchema).toHaveBeenCalledOnce();
  });

  test("does not report without an authenticated user", async () => {
    mockUser(undefined);
    useInfraStore().status = Status.CREATED;

    useUsage();
    await flushPromises();

    expect(fetchSchema).not.toHaveBeenCalled();

    mockUser({ getIdToken: vi.fn<() => Promise<string>>().mockResolvedValue(TOKEN) }, false);
    await flushPromises();

    expect(fetchSchema).not.toHaveBeenCalled();
  });

  test("logs a failed report without throwing or logging to activity", async () => {
    useInfraStore().status = Status.CREATED;
    const error = new Error("Cloud API unreachable");
    vi.mocked(fetchSchema).mockRejectedValue(error);
    const consolaSpy = vi.spyOn(consola, "error").mockReturnValue(undefined);

    const { reportUsageSession } = useUsage();
    await flushPromises();

    await expect(reportUsageSession()).resolves.toBeUndefined();
    expect(consolaSpy).toHaveBeenCalledWith("[Usage] Failed to report the usage session:", error);
    expect(useActivityStore().entries).toHaveLength(0);
    expect(useActivityStore().error_count).toBe(0);
  });
});
