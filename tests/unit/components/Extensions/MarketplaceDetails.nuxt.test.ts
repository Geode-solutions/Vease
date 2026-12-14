import { type FailedExtension, useAppStore } from "@ogw_front/stores/app";
import { GLASS_CARD_STUB, mountWithPlugins, setupActivePinia } from "@vease_tests/utils";
import { VBtn, VProgressCircular } from "vuetify/components";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { type importExtensionFile, importExtensionURL } from "@ogw_front/utils/extension";
import type GlassCardComponent from "@ogw_front/components/GlassCard.vue";
import MarketplaceDetails from "@vease/components/Extensions/MarketplaceDetails.vue";
import type { MarketplaceExtension } from "@vease/types/marketplace_extension";
import { flushPromises } from "@vue/test-utils";
import { useAuth } from "@vease/composables/auth";
import { useExtensions } from "@vease/composables/extensions";
import { useInfraStore } from "@ogw_front/stores/infra";

vi.setConfig({ testTimeout: 10_000 });

vi.mock(import("@ogw_front/utils/extension"), () => ({
  importExtensionFile: vi.fn<typeof importExtensionFile>(),
  importExtensionURL: vi.fn<typeof importExtensionURL>(),
}));

vi.mock(import("@ogw_front/components/GlassCard.vue"), () => ({
  // oxlint-disable-next-line no-unsafe-type-assertion -- simplified component stub cast to the real component's module type, established repo pattern.
  default: GLASS_CARD_STUB as unknown as typeof GlassCardComponent,
}));

vi.mock(import("@ogw_front/stores/app"), () => ({
  useAppStore: vi.fn<typeof useAppStore>(),
}));

vi.mock(import("@ogw_front/stores/infra"), () => ({
  useInfraStore: vi.fn<typeof useInfraStore>(),
}));

vi.mock(import("@vease/composables/extensions"), () => ({
  useExtensions: vi.fn<typeof useExtensions>(),
}));

vi.mock(import("@vease/composables/auth"), () => ({
  useAuth: vi.fn<typeof useAuth>(),
}));

const ID_TOKEN = "id-token";

const mockExtensionUrl = "blob:http://localhost/ext-alpha.js";

const sampleExtension: MarketplaceExtension = {
  id: "ext-alpha",
  description: "Alpha extension description",
  version: "1.0.0",
  readme: "# Alpha Readme\nThis is alpha extension documentation.",
};

const extensionWithoutReadme: MarketplaceExtension = {
  id: "ext-beta",
  description: "Beta extension description",
  version: "2.1.0",
};

describe("the MarketplaceDetails component", () => {
  const downloadExtensionMock = vi.fn<(id: string) => Promise<string>>();
  const getFailedExtensionsMock = vi.fn<() => FailedExtension[]>();

  beforeEach(() => {
    setupActivePinia();

    downloadExtensionMock.mockReset();
    downloadExtensionMock.mockResolvedValue(mockExtensionUrl);
    getFailedExtensionsMock.mockReset();
    getFailedExtensionsMock.mockReturnValue([]);

    const extensionsStub = {
      downloadExtension: downloadExtensionMock,
      allowedExtensions: vi.fn<() => Promise<MarketplaceExtension[]>>(),
    };
    vi.mocked(useExtensions).mockReturnValue(
      // oxlint-disable-next-line no-unsafe-type-assertion -- simplified mock cast to full composable return type, established repo pattern.
      extensionsStub as unknown as ReturnType<typeof useExtensions>,
    );

    const appStoreStub = {
      getExtension: vi.fn<(id: string) => unknown>().mockReturnValue(undefined),
      getFailedExtensions: getFailedExtensionsMock,
    };
    vi.mocked(useAppStore).mockReturnValue(
      // oxlint-disable-next-line no-unsafe-type-assertion -- simplified mock cast to full store return type, established repo pattern.
      appStoreStub as unknown as ReturnType<typeof useAppStore>,
    );

    const infraStoreStub = {};
    vi.mocked(useInfraStore).mockReturnValue(
      // oxlint-disable-next-line no-unsafe-type-assertion -- simplified mock cast to full store return type, established repo pattern.
      infraStoreStub as unknown as ReturnType<typeof useInfraStore>,
    );

    const authStub = {
      user: ref({ getIdToken: vi.fn<() => Promise<string>>().mockResolvedValue(ID_TOKEN) }),
    };
    vi.mocked(useAuth).mockReturnValue(
      // oxlint-disable-next-line no-unsafe-type-assertion -- simplified mock cast to full composable return type, established repo pattern.
      authStub as unknown as ReturnType<typeof useAuth>,
    );

    vi.mocked(importExtensionURL).mockReset();
    vi.mocked(importExtensionURL).mockResolvedValue([]);
  });

  test("renders empty marketplace placeholder when no extension is provided", () => {
    const wrapper = mountWithPlugins(MarketplaceDetails, {
      props: { extension: undefined, pending: false },
    });

    expect(wrapper.text()).toContain("Marketplace");
    expect(wrapper.text()).toContain(
      "Select an extension from the list to view its details and install it.",
    );
  });

  test("renders loading circular progress when pending is true", () => {
    const wrapper = mountWithPlugins(MarketplaceDetails, {
      props: { extension: undefined, pending: true },
    });

    expect(wrapper.findComponent(VProgressCircular).exists()).toBe(true);
    expect(wrapper.text()).toContain("Loading marketplace content...");
  });

  test("renders extension details header and readme when extension is passed", () => {
    const wrapper = mountWithPlugins(MarketplaceDetails, {
      props: { extension: sampleExtension, pending: false },
    });

    expect(wrapper.text()).toContain("ext-alpha");
    expect(wrapper.text()).toContain("v1.0.0");
    expect(wrapper.text()).toContain("Install Extension");
    expect(wrapper.text()).toContain("Alpha Readme");
  });

  test("renders fallback readme message when extension lacks a readme", () => {
    const wrapper = mountWithPlugins(MarketplaceDetails, {
      props: { extension: extensionWithoutReadme, pending: false },
    });

    expect(wrapper.text()).toContain("No README provided for this extension.");
  });

  test("disables install button and shows installed text if extension is already installed", () => {
    const installedAppStoreStub = {
      getExtension: vi.fn<(id: string) => unknown>().mockReturnValue({ id: "ext-alpha" }),
    };
    vi.mocked(useAppStore).mockReturnValue(
      // oxlint-disable-next-line no-unsafe-type-assertion -- simplified mock cast to full store return type, established repo pattern.
      installedAppStoreStub as unknown as ReturnType<typeof useAppStore>,
    );

    const wrapper = mountWithPlugins(MarketplaceDetails, {
      props: { extension: sampleExtension, pending: false },
    });

    const button = wrapper.findComponent(VBtn);

    expect(wrapper.text()).toContain("Already installed");
    expect(button.props("disabled")).toBe(true);
  });

  test("installs extension successfully with the user's token when clicking the install button", async () => {
    const wrapper = mountWithPlugins(MarketplaceDetails, {
      props: { extension: sampleExtension, pending: false },
    });

    const button = wrapper.findComponent(VBtn);
    await button.trigger("click");
    await flushPromises();

    expect(downloadExtensionMock.mock.calls).toStrictEqual([["ext-alpha"]]);
    expect(vi.mocked(importExtensionURL).mock.calls).toStrictEqual([[mockExtensionUrl, ID_TOKEN]]);
    expect(wrapper.text()).toContain("Extension installed successfully!");
  });

  test("displays installation error message when downloadExtension fails", async () => {
    const failureMessage = "Network error downloading extension";
    downloadExtensionMock.mockRejectedValue(new Error(failureMessage));

    const wrapper = mountWithPlugins(MarketplaceDetails, {
      props: { extension: sampleExtension, pending: false },
    });

    const button = wrapper.findComponent(VBtn);
    await button.trigger("click");

    expect(wrapper.text()).toContain(failureMessage);
  });

  test("displays generic installation error message when thrown value is not Error instance", async () => {
    downloadExtensionMock.mockRejectedValue("unexpected error string");

    const wrapper = mountWithPlugins(MarketplaceDetails, {
      props: { extension: sampleExtension, pending: false },
    });

    const button = wrapper.findComponent(VBtn);
    await button.trigger("click");

    expect(wrapper.text()).toContain("Failed to install extension.");
  });

  test("displays the load error instead of a success when the installed extension failed", async () => {
    const loadError = "Extension ext-alpha did not load within 30 s";
    getFailedExtensionsMock.mockReturnValue([{ id: "ext-alpha", message: loadError }]);

    const wrapper = mountWithPlugins(MarketplaceDetails, {
      props: { extension: sampleExtension, pending: false },
    });

    const button = wrapper.findComponent(VBtn);
    await button.trigger("click");
    await flushPromises();

    expect(wrapper.text()).toContain(loadError);
    expect(wrapper.text()).not.toContain("Extension installed successfully!");
  });
});
