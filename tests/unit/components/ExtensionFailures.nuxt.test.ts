// The extension panel with extensions that failed to load: listed, removable, never a success
import { type FailedExtension, useAppStore } from "@ogw_front/stores/app";
import { GLASS_CARD_STUB, mountWithPlugins, setupActivePinia } from "@vease_tests/utils";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { defineComponent, ref } from "vue";
import DragAndDrop from "@ogw_front/components/DragAndDrop.vue";
import Extension from "@vease/components/Extension.vue";
import type GlassCardComponent from "@ogw_front/components/GlassCard.vue";
import { flushPromises } from "@vue/test-utils";
import { importExtensionFile } from "@ogw_front/utils/extension";
import { mockAuthComposable } from "@vease_tests/utils/auth_composable_mock";
import type { useAuth } from "@vease/composables/auth";
import { useInfraStore } from "@ogw_front/stores/infra";

vi.setConfig({ testTimeout: 10_000 });

vi.mock(import("@ogw_front/components/DragAndDrop.vue"), () => ({
  default: defineComponent({
    name: "DragAndDrop",
    template: "<div class='drag-and-drop-stub' />",
  }),
}));

vi.mock(import("@ogw_front/components/GlassCard.vue"), () => ({
  // oxlint-disable-next-line no-unsafe-type-assertion -- simplified stub cast to the component type, established repo pattern.
  default: GLASS_CARD_STUB as unknown as typeof GlassCardComponent,
}));

vi.mock(import("@ogw_front/utils/extension"), () => ({
  importExtensionFile: vi.fn<typeof importExtensionFile>(),
}));

vi.mock(import("@ogw_front/stores/app"), () => ({
  useAppStore: vi.fn<typeof useAppStore>(),
}));

vi.mock(import("@ogw_front/stores/infra"), () => ({
  useInfraStore: vi.fn<typeof useInfraStore>(),
}));

vi.mock(import("@vease/composables/auth"), () => ({
  useAuth: vi.fn<typeof useAuth>(),
}));

const FAILED_ID = "ext-broken";
const FAILED_MESSAGE = "Extension ext-broken did not load within 30 s";
const LOADED_NAME = "Sample Extension";
const REMOVE_ERROR = "Kill route unreachable";

type ImportedExtensions = Awaited<ReturnType<typeof importExtensionFile>>;

function dropExtensionFile(wrapper: ReturnType<typeof mountWithPlugins>): void {
  const file = new File(["dummy"], "plugin.vext", { type: "application/octet-stream" });
  wrapper.findComponent(DragAndDrop).vm.$emit("files-selected", [file]);
}

async function removeThroughDialog(wrapper: ReturnType<typeof mountWithPlugins>): Promise<void> {
  await wrapper.find(`[data-testid="remove-failed-${FAILED_ID}"]`).trigger("click");
  await flushPromises();
  document.querySelector<HTMLElement>('[data-testid="confirm-remove"]')?.click();
  await flushPromises();
}

describe("the Extension component with failed extensions", () => {
  const failedExtensions = ref<FailedExtension[]>([]);
  const removeFailedExtensionMock = vi.fn<(id: string) => Promise<void>>();

  beforeEach(() => {
    setupActivePinia();
    failedExtensions.value = [];
    removeFailedExtensionMock.mockReset();
    removeFailedExtensionMock.mockImplementation(async (id) => {
      await Promise.resolve();
      failedExtensions.value = failedExtensions.value.filter((failed) => failed.id !== id);
    });
    const appStoreStub = {
      getLoadedExtensions: (): unknown[] => [],
      getFailedExtensions: (): FailedExtension[] => failedExtensions.value,
      removeFailedExtension: removeFailedExtensionMock,
    };
    vi.mocked(useAppStore).mockReturnValue(
      // oxlint-disable-next-line no-unsafe-type-assertion -- simplified mock cast to full store return type, established repo pattern.
      appStoreStub as unknown as ReturnType<typeof useAppStore>,
    );
    vi.mocked(useInfraStore).mockReturnValue(
      // oxlint-disable-next-line no-unsafe-type-assertion -- simplified mock cast to full store return type, established repo pattern.
      { app_mode: "DESKTOP" } as unknown as ReturnType<typeof useInfraStore>,
    );
    // Importing an extension sends the user's token
    mockAuthComposable(true, {
      getIdToken: vi.fn<() => Promise<string>>().mockResolvedValue("token"),
    });
    vi.mocked(importExtensionFile).mockReset();
    vi.mocked(importExtensionFile).mockResolvedValue([]);
  });

  test("does not report a success when the imported extension failed to load", async () => {
    const wrapper = mountWithPlugins(Extension);
    dropExtensionFile(wrapper);
    await flushPromises();

    expect(wrapper.text()).not.toContain("Successfully loaded");
  });

  test("reports a success for each extension actually loaded", async () => {
    vi.mocked(importExtensionFile).mockResolvedValue(
      // oxlint-disable-next-line no-unsafe-type-assertion -- only the name is read, the module is irrelevant here
      [{ id: "ext-loaded", name: LOADED_NAME, version: "1.0.0" }] as unknown as ImportedExtensions,
    );
    const wrapper = mountWithPlugins(Extension);
    dropExtensionFile(wrapper);
    await flushPromises();

    expect(wrapper.text()).toContain("Successfully loaded 1 extension !");
  });

  test("lists the failed extensions with their error message", async () => {
    const wrapper = mountWithPlugins(Extension);

    expect(wrapper.text()).toContain("No extensions loaded yet");

    failedExtensions.value = [{ id: FAILED_ID, message: FAILED_MESSAGE }];
    await flushPromises();

    expect(wrapper.text()).toContain("Failed Extensions");
    expect(wrapper.text()).toContain(FAILED_ID);
    expect(wrapper.text()).toContain(FAILED_MESSAGE);
    expect(wrapper.text()).not.toContain("No extensions loaded yet");
  });

  test("removes a failed extension once the removal is confirmed", async () => {
    failedExtensions.value = [{ id: FAILED_ID, message: FAILED_MESSAGE }];
    const wrapper = mountWithPlugins(Extension, { attachTo: document.body });
    await removeThroughDialog(wrapper);

    expect(removeFailedExtensionMock.mock.calls).toStrictEqual([[FAILED_ID]]);
    expect(wrapper.text()).not.toContain(FAILED_MESSAGE);

    wrapper.unmount();
  });

  test("shows the error when a failed extension cannot be removed", async () => {
    removeFailedExtensionMock.mockRejectedValue(new Error(REMOVE_ERROR));
    failedExtensions.value = [{ id: FAILED_ID, message: FAILED_MESSAGE }];
    const wrapper = mountWithPlugins(Extension, { attachTo: document.body });
    await removeThroughDialog(wrapper);

    expect(wrapper.text()).toContain(REMOVE_ERROR);
    expect(wrapper.text()).toContain(FAILED_MESSAGE);

    wrapper.unmount();
  });
});
