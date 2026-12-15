import { beforeEach, describe, expect, test, vi } from "vitest";
import { mountWithPlugins, setupActivePinia } from "@vease_tests/utils";
import Terms from "@vease/components/Auth/Terms.vue";
import { ref } from "vue";
import { useAuth } from "@vease/composables/auth";
import { useTerms } from "@vease/composables/terms";

vi.setConfig({ testTimeout: 10_000 });

vi.mock(import("@vease/composables/auth"), () => ({
  useAuth: vi.fn<typeof useAuth>(),
}));

vi.mock(import("@vease/composables/terms"), () => ({
  useTerms: vi.fn<typeof useTerms>(),
}));

describe("terms component", () => {
  const termsStatus = ref<ReturnType<typeof useTerms>["termsStatus"]["value"]>("required");
  const logoutMock = vi.fn<() => Promise<void>>().mockResolvedValue(undefined);
  const checkTermsMock = vi.fn<() => Promise<void>>().mockResolvedValue(undefined);
  const acceptTermsMock = vi.fn<() => Promise<void>>().mockResolvedValue(undefined);

  beforeEach(() => {
    setupActivePinia();
    vi.clearAllMocks();
    termsStatus.value = "required";
    vi.mocked(useAuth, { partial: true }).mockReturnValue({ logout: logoutMock });
    vi.mocked(useTerms, { partial: true }).mockReturnValue({
      termsStatus,
      termsVersion: ref("2026-12-v1"),
      termsText: ref("## Article 1\n- First rule <img src=x>"),
      isAccepting: ref(false),
      checkTerms: checkTermsMock,
      acceptTerms: acceptTermsMock,
    });
  });

  test("shows the text and records the acceptance", async () => {
    const wrapper = mountWithPlugins(Terms, { attachTo: document.body });

    expect(wrapper.text()).toContain("Version 2026-12-v1");

    const termsText = wrapper.find("[data-testid='termsText']");
    expect(termsText.find("h2").text()).toBe("Article 1");
    expect(termsText.find("li").text()).toBe("First rule <img src=x>");

    await wrapper.find("[data-testid='termsAcceptButton']").trigger("click");

    // oxlint-disable-next-line vitest/prefer-called-times -- shared config also enables the contradictory prefer-called-once
    expect(acceptTermsMock).toHaveBeenCalledOnce();
  });

  test("logs out when the terms are declined", async () => {
    const wrapper = mountWithPlugins(Terms, { attachTo: document.body });

    await wrapper.find("[data-testid='termsDeclineButton']").trigger("click");

    // oxlint-disable-next-line vitest/prefer-called-times -- shared config also enables the contradictory prefer-called-once
    expect(logoutMock).toHaveBeenCalledOnce();
    expect(acceptTermsMock).not.toHaveBeenCalled();
  });

  test("checks the terms again on retry after an error", async () => {
    termsStatus.value = "error";
    const wrapper = mountWithPlugins(Terms, { attachTo: document.body });

    expect(wrapper.text()).toContain("Cannot check the terms of use.");

    await wrapper.find("[data-testid='termsRetryButton']").trigger("click");

    // oxlint-disable-next-line vitest/prefer-called-times -- shared config also enables the contradictory prefer-called-once
    expect(checkTermsMock).toHaveBeenCalledOnce();
  });
});
