import { beforeEach, describe, expect, test, vi } from "vitest";
import { mountWithPlugins, setupActivePinia } from "@vease_tests/utils";
import PreferencesMenu from "@vease/components/Layout/PreferencesMenu.vue";
import { flushPromises } from "@vue/test-utils";
import { useFeaturesStore } from "@ogw_front/stores/features";
import { useLanguage } from "@ogw_front/composables/language";

vi.setConfig({ testTimeout: 10_000 });

async function openPreferences(): Promise<ReturnType<typeof mountWithPlugins>> {
  const wrapper = mountWithPlugins(PreferencesMenu, { attachTo: document.body });
  await wrapper.find("[data-testid='preferencesButton']").trigger("click");
  await flushPromises();
  return wrapper;
}

async function choose(preference: string, value: string): Promise<void> {
  document
    .querySelector<HTMLInputElement>(`[data-testid='${preference}'] input[value='${value}']`)
    ?.click();
  await flushPromises();
}

describe("the preferences menu", () => {
  beforeEach(() => {
    localStorage.clear();
    setupActivePinia();
  });

  test("changes the language of the interface and remembers it", async () => {
    const wrapper = await openPreferences();

    await choose("languagePreference", "fr");

    expect(useLanguage().language.value).toBe("fr");
    expect(document.querySelector("[data-testid='preferences']")?.textContent).toContain("Langue");
    expect(localStorage.getItem("ogw-language")).toBe('"fr"');

    wrapper.unmount();
  });

  test("changes when the dots go away", async () => {
    const wrapper = await openPreferences();

    await choose("dotsPreference", "off");

    expect(useFeaturesStore().dotMode).toBe("off");
    expect(localStorage.getItem("ogw-features")).toBe('{"dots":"off","viewed":{}}');

    wrapper.unmount();
  });
});
