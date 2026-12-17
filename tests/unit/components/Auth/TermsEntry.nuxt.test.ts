import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { enableAutoUnmount, flushPromises } from "@vue/test-utils";
import { mountWithPlugins, setupActivePinia } from "@vease_tests/utils";
import TermsDialog from "@vease/components/Auth/TermsDialog.vue";
import TermsEntry from "@vease/components/Auth/TermsEntry.vue";
import { fetchSchema } from "@ogw_shared/utils/fetch_schema";
import { ref } from "vue";
import { useAuth } from "@vease/composables/auth";

vi.setConfig({ testTimeout: 10_000 });

vi.mock(import("@vease/composables/auth"), () => ({
  useAuth: vi.fn<typeof useAuth>(),
}));

vi.mock(import("@ogw_shared/utils/fetch_schema"), () => ({
  fetchSchema: vi.fn<typeof fetchSchema>(),
}));

const VERSION = "2026-12-v1";
const ACCEPTED_AT = "2026-12-16T10:00:00.000Z";

enableAutoUnmount(afterEach);

async function openTerms(): Promise<ReturnType<typeof mountWithPlugins>> {
  const wrapper = mountWithPlugins(TermsEntry, { attachTo: document.body });
  await wrapper.find("[data-testid='termsEntryButton']").trigger("click");
  await flushPromises();
  return wrapper;
}

// The dialog and the printed copy are teleported out of the component
function findInPage(selector: string): HTMLElement {
  const element = document.querySelector<HTMLElement>(selector);
  if (element === null) {
    throw new Error(`${selector} not found`);
  }
  return element;
}

describe("terms entry component", () => {
  beforeEach(() => {
    setupActivePinia();
    vi.mocked(fetchSchema).mockReset();
    const user = ref({ getIdToken: vi.fn<() => Promise<string>>().mockResolvedValue("id-token") });
    vi.mocked(useAuth, { partial: true, deep: true }).mockReturnValue({ user });
  });

  test("opens the version in force with its date and the acceptance of the user", async () => {
    vi.mocked(fetchSchema)
      .mockResolvedValueOnce({
        accepted: true,
        version: VERSION,
        acceptedVersion: VERSION,
        acceptedAt: ACCEPTED_AT,
      })
      .mockResolvedValueOnce({ version: VERSION, date: "2026-12-15", text: "## Article 1" });
    const print = vi.fn<() => void>();
    vi.stubGlobal("print", print);

    await openTerms();

    expect(findInPage("[data-testid='termsVersion']").textContent).toBe(
      `Version ${VERSION}, published on 2026-12-15`,
    );
    expect(findInPage("[data-testid='termsAcceptance']").textContent).toBe(
      `You accepted version ${VERSION} on ${new Date(ACCEPTED_AT).toLocaleString()}`,
    );
    expect(findInPage("body > .print-only h2").textContent).toBe("Article 1");

    findInPage("[data-testid='termsPrintButton']").click();
    vi.unstubAllGlobals();

    expect(print).toHaveBeenCalledWith();
  });

  test("tells when no terms are in force", async () => {
    vi.mocked(fetchSchema).mockResolvedValueOnce({ accepted: true });

    const wrapper = await openTerms();

    expect(wrapper.find("[data-testid='termsEntryMessage']").text()).toContain("No terms of use");
    expect(wrapper.findComponent(TermsDialog).exists()).toBe(false);
  });

  test("tells when the terms cannot be loaded", async () => {
    vi.mocked(fetchSchema).mockRejectedValueOnce(new Error("Network error"));

    const wrapper = await openTerms();

    expect(wrapper.find("[data-testid='termsEntryMessage']").text()).toContain("Cannot open");
  });
});
