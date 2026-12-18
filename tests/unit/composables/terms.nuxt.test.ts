// Third party imports
import { beforeEach, describe, expect, test, vi } from "vitest";
import { clearNuxtState, useRuntimeConfig } from "#imports";
import { computed, ref } from "vue";

// Local imports
import { fetchSchema } from "@ogw_shared/utils/fetch_schema";
import { setupActivePinia } from "@vease_tests/utils";
import { useAuth } from "@vease/composables/auth";
import { useTerms } from "@vease/composables/terms";

vi.setConfig({ testTimeout: 10_000 });

vi.mock(import("@vease/composables/auth"), () => ({
  useAuth: vi.fn<typeof useAuth>(),
}));

vi.mock(import("@ogw_shared/utils/fetch_schema"), () => ({
  fetchSchema: vi.fn<typeof fetchSchema>(),
}));

const TOKEN = "id-token";
const VERSION = "2026-12-v1";
const DATE = "2026-12-15";
const TEXT = "## Terms of use\n- First rule";
const TERMS_STATES = [
  "terms_status",
  "terms_version",
  "terms_text",
  "terms_date",
  "terms_update",
  "terms_accepting",
  "terms_accept_failed",
  "terms_request",
];

function mockUser(getIdToken = vi.fn<() => Promise<string>>().mockResolvedValue(TOKEN)): void {
  const userRef = ref({ getIdToken });
  /* oxlint-disable no-unsafe-type-assertion -- partial composable: the terms only read user and isUserAuthenticated */
  const authMock = {
    user: userRef,
    isUserAuthenticated: computed(() => true),
  } as unknown as ReturnType<typeof useAuth>;
  /* oxlint-enable no-unsafe-type-assertion */
  vi.mocked(useAuth).mockReturnValue(authMock);
}

function expectRequest(id: string, params?: unknown): void {
  expect(fetchSchema).toHaveBeenCalledWith({
    // oxlint-disable-next-line no-unsafe-assignment -- expect.objectContaining() is typed as any by vitest
    schema: expect.objectContaining({ $id: id }),
    params,
    baseURL: useRuntimeConfig().public.CLOUD_API_URL,
    headers: { Authorization: `Bearer ${TOKEN}` },
  });
}

describe("the useTerms composable", () => {
  beforeEach(() => {
    setupActivePinia();
    clearNuxtState(TERMS_STATES);
    vi.mocked(fetchSchema).mockReset();
    mockUser();
  });

  describe("the checkTerms action", () => {
    test("accepts when the current version is already accepted", async () => {
      vi.mocked(fetchSchema).mockResolvedValueOnce({ accepted: true });

      const { checkTerms, termsStatus } = useTerms();
      await checkTerms();

      expect(termsStatus.value).toBe("accepted");

      expectRequest("cloud_api/terms/status");

      // oxlint-disable-next-line vitest/prefer-called-times -- shared config also enables the contradictory prefer-called-once
      expect(fetchSchema).toHaveBeenCalledOnce();
    });

    test("loads the text when the current version is not accepted", async () => {
      vi.mocked(fetchSchema)
        .mockResolvedValueOnce({ accepted: false, version: VERSION })
        .mockResolvedValueOnce({ version: VERSION, date: DATE, text: TEXT });

      const { checkTerms, termsStatus, termsVersion, termsText, termsDate, isTermsUpdate } =
        useTerms();
      await checkTerms();

      expect(termsStatus.value).toBe("required");
      expect(termsVersion.value).toBe(VERSION);
      expect(termsText.value).toBe(TEXT);
      expect(termsDate.value).toBe(DATE);
      expect(isTermsUpdate.value).toBe(false);

      expectRequest("cloud_api/terms/text");
    });

    test("tells an update when an earlier version was accepted", async () => {
      vi.mocked(fetchSchema)
        .mockResolvedValueOnce({ accepted: false, version: VERSION, acceptedVersion: "2026-11-v1" })
        .mockResolvedValueOnce({ version: VERSION, date: DATE, text: TEXT });

      const { checkTerms, isTermsUpdate } = useTerms();
      await checkTerms();

      expect(isTermsUpdate.value).toBe(true);
    });

    test("ignores a check answered after a reset", async () => {
      const { promise, resolve } = Promise.withResolvers<unknown>();
      vi.mocked(fetchSchema).mockReturnValueOnce(promise);

      const { checkTerms, resetTerms, termsStatus } = useTerms();
      const check = checkTerms();
      resetTerms();
      resolve({ accepted: true });
      await check;

      expect(termsStatus.value).toBe("checking");
    });

    test("fails when the Cloud API does not answer", async () => {
      vi.mocked(fetchSchema).mockRejectedValueOnce(new Error("Network error"));

      const { checkTerms, termsStatus } = useTerms();
      await checkTerms();

      expect(termsStatus.value).toBe("error");
    });
  });

  test("fails when the token cannot be refreshed", async () => {
    mockUser(vi.fn<() => Promise<string>>().mockRejectedValue(new Error("Network error")));

    const { checkTerms, termsStatus } = useTerms();
    await checkTerms();

    expect(termsStatus.value).toBe("error");
  });

  describe("the acceptTerms action", () => {
    beforeEach(async () => {
      vi.mocked(fetchSchema)
        .mockResolvedValueOnce({ accepted: false, version: VERSION })
        .mockResolvedValueOnce({ version: VERSION, date: DATE, text: TEXT });
      await useTerms().checkTerms();
    });

    test("records the version shown", async () => {
      vi.mocked(fetchSchema).mockResolvedValueOnce({});
      vi.spyOn(navigator, "platform", "get").mockReturnValue("Linux x86_64");

      const { acceptTerms, termsStatus } = useTerms();
      await acceptTerms();

      expect(termsStatus.value).toBe("accepted");

      expectRequest("cloud_api/terms/accept", {
        version: VERSION,
        appVersion: useRuntimeConfig().public.VERSION,
        platform: "Linux x86_64",
      });
    });

    test("ignores an acceptance answered after a reset", async () => {
      const { promise, resolve } = Promise.withResolvers<unknown>();
      vi.mocked(fetchSchema).mockReturnValueOnce(promise);

      const { acceptTerms, resetTerms, termsStatus } = useTerms();
      const accept = acceptTerms();
      resetTerms();
      resolve({});
      await accept;

      expect(termsStatus.value).toBe("checking");
    });

    test("checks again when the acceptance is refused", async () => {
      const newVersion = "2026-12-v2";
      vi.mocked(fetchSchema)
        .mockRejectedValueOnce(new Error("The terms of use changed"))
        .mockResolvedValueOnce({ accepted: false, version: newVersion })
        .mockResolvedValueOnce({ version: newVersion, date: DATE, text: TEXT });

      const { acceptTerms, termsStatus, termsVersion, hasAcceptFailed } = useTerms();
      await acceptTerms();

      expect(termsStatus.value).toBe("required");
      expect(termsVersion.value).toBe(newVersion);
      expect(hasAcceptFailed.value).toBe(false);
    });

    test("tells the failure when the same version is still to accept", async () => {
      vi.mocked(fetchSchema)
        .mockRejectedValueOnce(new Error("Failed to record the terms acceptance"))
        .mockResolvedValueOnce({ accepted: false, version: VERSION })
        .mockResolvedValueOnce({ version: VERSION, date: DATE, text: TEXT });

      const { acceptTerms, termsStatus, hasAcceptFailed } = useTerms();
      await acceptTerms();

      expect(termsStatus.value).toBe("required");
      expect(hasAcceptFailed.value).toBe(true);
    });
  });
});
