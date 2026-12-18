import { beforeEach, describe, expect, test, vi } from "vitest";
import { mountWithPlugins, setupActivePinia } from "@vease_tests/utils";
import { nextTick, ref } from "vue";
import MarkdownText from "@vease/components/MarkdownText.vue";
import Terms from "@vease/components/Auth/Terms.vue";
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
  const termsVersion = ref("2026-12-v1");
  const isTermsUpdate = ref(false);
  const hasAcceptFailed = ref(false);
  const logoutMock = vi.fn<() => Promise<void>>().mockResolvedValue(undefined);
  const checkTermsMock = vi.fn<() => Promise<void>>().mockResolvedValue(undefined);
  const acceptTermsMock = vi.fn<() => Promise<void>>().mockResolvedValue(undefined);

  beforeEach(() => {
    setupActivePinia();
    vi.clearAllMocks();
    termsStatus.value = "required";
    termsVersion.value = "2026-12-v1";
    isTermsUpdate.value = false;
    hasAcceptFailed.value = false;
    vi.mocked(useAuth, { partial: true }).mockReturnValue({ logout: logoutMock });
    vi.mocked(useTerms, { partial: true }).mockReturnValue({
      termsStatus,
      termsVersion,
      isTermsUpdate,
      termsText: ref("## Article 1\n- First rule <img src=x>"),
      termsDate: ref("2026-12-15"),
      isAccepting: ref(false),
      hasAcceptFailed,
      checkTerms: checkTermsMock,
      acceptTerms: acceptTermsMock,
    });
  });

  test("records the acceptance once the box is ticked", async () => {
    const wrapper = mountWithPlugins(Terms, { attachTo: document.body });
    const acceptButton = wrapper.find("[data-testid='termsAcceptButton']");

    expect(wrapper.text()).toContain("One last thing before you dive in");
    expect(acceptButton.attributes("disabled")).toBeDefined();

    await wrapper.find("input[type='checkbox']").setValue(true);
    await acceptButton.trigger("click");

    // oxlint-disable-next-line vitest/prefer-called-times -- shared config also enables the contradictory prefer-called-once
    expect(acceptTermsMock).toHaveBeenCalledOnce();
  });

  test("opens the text from the link without ticking the box", async () => {
    const wrapper = mountWithPlugins(Terms, { attachTo: document.body });

    await wrapper.find("[data-testid='termsLink']").trigger("click");

    const termsText = wrapper.findComponent(MarkdownText);

    expect(termsText.find("h2").text()).toBe("Article 1");
    expect(termsText.find("li").text()).toBe("First rule <img src=x>");
    expect(wrapper.find<HTMLInputElement>("input[type='checkbox']").element.checked).toBe(false);
  });

  test("asks for the agreement again when the version changes", async () => {
    const wrapper = mountWithPlugins(Terms, { attachTo: document.body });
    await wrapper.find("input[type='checkbox']").setValue(true);

    termsVersion.value = "2026-12-v2";
    isTermsUpdate.value = true;
    await nextTick();

    expect(wrapper.text()).toContain("We've updated our Terms of Use");
    expect(wrapper.find<HTMLInputElement>("input[type='checkbox']").element.checked).toBe(false);
  });

  test("tells that the acceptance could not be recorded", () => {
    hasAcceptFailed.value = true;
    const wrapper = mountWithPlugins(Terms, { attachTo: document.body });

    expect(wrapper.find("[data-testid='termsAcceptError']").text()).toContain(
      "could not be recorded",
    );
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
