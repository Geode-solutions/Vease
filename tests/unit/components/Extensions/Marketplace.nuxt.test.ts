import { GLASS_CARD_STUB, mountWithPlugins, setupActivePinia } from "@vease_tests/utils";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { enableAutoUnmount, flushPromises } from "@vue/test-utils";
import type GlassCardComponent from "@ogw_front/components/GlassCard.vue";
import Marketplace from "@vease/components/Extensions/Marketplace.vue";
import MarketplaceDetails from "@vease/components/Extensions/MarketplaceDetails.vue";
import type { MarketplaceExtension } from "@vease/types/marketplace_extension";
import MarketplaceSidebar from "@vease/components/Extensions/MarketplaceSidebar.vue";
import { nextTick } from "vue";
import { useAppStore } from "@ogw_front/stores/app";
import { useAuth } from "@vease/composables/auth";
import { useExtensions } from "@vease/composables/extensions";
import { useState } from "#imports";

vi.setConfig({ testTimeout: 10_000 });

vi.mock(import("@vease/composables/auth"), () => ({
  useAuth: vi.fn<typeof useAuth>(),
}));

vi.mock(import("@vease/composables/extensions"), () => ({
  useExtensions: vi.fn<typeof useExtensions>(),
}));

vi.mock(import("@ogw_front/components/GlassCard.vue"), () => ({
  // oxlint-disable-next-line no-unsafe-type-assertion -- simplified component stub cast to the real component's module type, established repo pattern.
  default: GLASS_CARD_STUB as unknown as typeof GlassCardComponent,
}));

vi.mock(import("@ogw_front/stores/app"), () => ({
  useAppStore: vi.fn<typeof useAppStore>(),
}));

const sampleExtension: MarketplaceExtension = {
  id: "ext-alpha",
  description: "Alpha extension description",
  version: "1.0.0",
};

// A mounted instance keeps its handler on the shared "extensions" data
enableAutoUnmount(afterEach);

describe("the Marketplace component", () => {
  const allowedExtensionsMock = vi.fn<() => Promise<MarketplaceExtension[]>>();

  beforeEach(() => {
    setupActivePinia();
    useState("terms_status").value = "accepted";

    allowedExtensionsMock.mockReset();
    allowedExtensionsMock.mockResolvedValue([sampleExtension]);

    const appStoreStub = {
      getExtension: vi.fn<(id: string) => unknown>().mockReturnValue(undefined),
    };
    vi.mocked(useAppStore).mockReturnValue(
      // oxlint-disable-next-line no-unsafe-type-assertion -- simplified mock cast to full store return type, established repo pattern.
      appStoreStub as unknown as ReturnType<typeof useAppStore>,
    );

    const extensionsStub = {
      allowedExtensions: allowedExtensionsMock,
      downloadExtension: vi.fn<() => Promise<string>>(),
    };
    vi.mocked(useExtensions).mockReturnValue(
      // oxlint-disable-next-line no-unsafe-type-assertion -- simplified mock cast to full composable return type, established repo pattern.
      extensionsStub as unknown as ReturnType<typeof useExtensions>,
    );

    const authStoreStub = {
      user: ref<{ email: string } | undefined>({ email: "user@example.com" }),
      isUserAuthenticated: computed(() => true),
      autoLogin: vi.fn<() => Promise<void>>(),
      register: vi.fn<() => Promise<void>>(),
      login: vi.fn<() => Promise<void>>(),
      logout: vi.fn<() => Promise<void>>(),
      deleteAccount: vi.fn<() => Promise<void>>(),
      resetPassword: vi.fn<() => Promise<void>>(),
    };
    vi.mocked(useAuth).mockReturnValue(
      // oxlint-disable-next-line no-unsafe-type-assertion -- simplified mock cast to full composable return type, established repo pattern.
      authStoreStub as unknown as ReturnType<typeof useAuth>,
    );
  });

  test("renders authentication required view when user is not logged in", () => {
    const unauthenticatedAuthStoreStub = {
      user: ref<{ email: string } | undefined>(undefined),
      isUserAuthenticated: computed(() => false),
      autoLogin: vi.fn<() => Promise<void>>(),
      register: vi.fn<() => Promise<void>>(),
      login: vi.fn<() => Promise<void>>(),
      logout: vi.fn<() => Promise<void>>(),
      deleteAccount: vi.fn<() => Promise<void>>(),
      resetPassword: vi.fn<() => Promise<void>>(),
    };
    vi.mocked(useAuth).mockReturnValue(
      // oxlint-disable-next-line no-unsafe-type-assertion -- simplified mock cast to full composable return type, established repo pattern.
      unauthenticatedAuthStoreStub as unknown as ReturnType<typeof useAuth>,
    );

    const wrapper = mountWithPlugins(Marketplace);

    expect(wrapper.text()).toContain("Authentication Required");
    expect(wrapper.text()).toContain("You must be logged in to access the marketplace");
    expect(wrapper.findComponent(MarketplaceSidebar).exists()).toBe(false);
    expect(wrapper.findComponent(MarketplaceDetails).exists()).toBe(false);
  });

  test("renders sidebar and details components when user is logged in", () => {
    const wrapper = mountWithPlugins(Marketplace);

    expect(wrapper.findComponent(MarketplaceSidebar).exists()).toBe(true);
    expect(wrapper.findComponent(MarketplaceDetails).exists()).toBe(true);
  });

  test("asks to accept the terms of use before listing the extensions", async () => {
    const termsStatus = useState("terms_status");
    termsStatus.value = "required";
    const wrapper = mountWithPlugins(Marketplace);
    await flushPromises();

    expect(wrapper.text()).toContain("You must accept the Terms of Use");
    expect(allowedExtensionsMock).not.toHaveBeenCalled();

    termsStatus.value = "accepted";
    await flushPromises();

    expect(wrapper.findComponent(MarketplaceSidebar).exists()).toBe(true);
    expect(allowedExtensionsMock).toHaveBeenCalledWith();
  });

  test("updates selected extension in details when sidebar emits update:modelValue", async () => {
    const wrapper = mountWithPlugins(Marketplace);

    const sidebar = wrapper.findComponent(MarketplaceSidebar);
    sidebar.vm.$emit("update:modelValue", sampleExtension);
    await nextTick();

    const details = wrapper.findComponent(MarketplaceDetails);

    expect(details.props("extension")).toStrictEqual(sampleExtension);
  });
});
