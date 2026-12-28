import { GLASS_CARD_STUB, setupActivePinia } from "@vease_tests/utils";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { mockInfraStore, mountTopBar } from "@vease_tests/utils/top_bar_harness";
import type GlassCard from "@ogw_front/components/GlassCard.vue";
import { exportProject } from "@ogw_front/composables/project_manager";
import type { getInfraStore } from "@vease/utils/external_stores";
import { mockAuthComposable } from "@vease_tests/utils/auth_composable_mock";
import { mockOpenProject } from "@vease_tests/utils/open_project_harness";
import type { useAuth } from "@vease/composables/auth";
import type { useOpenProject } from "@vease/composables/open_project";
import { useUserInterfaceStore } from "@vease/stores/user_interface";

vi.setConfig({ testTimeout: 10_000 });

vi.mock(import("@ogw_front/composables/project_manager"), () => ({
  exportProject: vi.fn<typeof exportProject>(),
}));

vi.mock(import("@vease/composables/open_project"), () => ({
  useOpenProject: vi.fn<typeof useOpenProject>(),
}));

vi.mock(import("@vease/composables/auth"), () => ({
  useAuth: vi.fn<typeof useAuth>(),
}));

vi.mock(import("@vease/utils/external_stores"), () => ({
  getInfraStore: vi.fn<typeof getInfraStore>(),
}));

vi.mock(import("@ogw_front/components/GlassCard.vue"), () => ({
  // oxlint-disable-next-line no-unsafe-type-assertion -- stub only implements the subset of GlassCard this suite touches; defineComponent() can't be used here as it would reference the "vue" import from inside the hoisted vi.mock factory, which breaks at runtime
  default: GLASS_CARD_STUB as unknown as typeof GlassCard,
}));

describe("topbar component", () => {
  let openProject = mockOpenProject();

  beforeEach(() => {
    setupActivePinia();
    mockInfraStore(true);
    mockAuthComposable(true);
    openProject = mockOpenProject();
  });

  test("renders title logo and action buttons", () => {
    const wrapper = mountTopBar();

    expect(wrapper.text()).toContain("Vease");
    expect(wrapper.find("[data-testid='layoutImportButton']").exists()).toBe(true);
    expect(wrapper.find("[data-testid='createButton']").exists()).toBe(true);
  });

  test("disables import and create buttons when microservices are disconnected", () => {
    mockInfraStore(false);
    const wrapper = mountTopBar();

    const importBtn = wrapper.find("[data-testid='layoutImportButton']");
    const createBtn = wrapper.find("[data-testid='createButton']");

    expect(importBtn.attributes("disabled")).toBeDefined();
    expect(createBtn.attributes("disabled")).toBeDefined();
  });

  test("toggles uistore flags when import and create buttons are clicked", async () => {
    const wrapper = mountTopBar();
    const userInterfaceStore = useUserInterfaceStore();

    const importBtn = wrapper.find("[data-testid='layoutImportButton']");
    await importBtn.trigger("click");

    expect(userInterfaceStore.showStepper).toBe(true);

    const createBtn = wrapper.find("[data-testid='createButton']");
    await createBtn.trigger("click");

    expect(userInterfaceStore.showCreateTools).toBe(true);
  });

  test("calls exportProject when export button is clicked", async () => {
    const wrapper = mountTopBar();

    const exportBtn = wrapper.find("[data-testid='exportProjectButton']");

    expect(exportBtn.exists()).toBe(true);

    await exportBtn.trigger("click");

    expect(exportProject).toHaveBeenCalledWith();
  });

  test("exporting a project closes the open panel", async () => {
    const wrapper = mountTopBar();
    const userInterfaceStore = useUserInterfaceStore();
    userInterfaceStore.setShowCreateTools(true);

    await wrapper.find("[data-testid='exportProjectButton']").trigger("click");

    expect(userInterfaceStore.showCreateTools).toBe(false);
  });

  test.each([
    "importProjectButton",
    "exportProjectButton",
    "openCloudProjectButton",
    "saveCloudProjectButton",
  ])("%s closes the project menu", async (testId) => {
    const wrapper = mountTopBar();
    const menu = wrapper.findComponent({ name: "VMenu" });
    await menu.setValue(true);

    expect(menu.props("modelValue")).toBe(true);

    await wrapper.find(`[data-testid='${testId}']`).trigger("click");

    expect(menu.props("modelValue")).toBe(false);
  });

  test("opens a selected vease project", async () => {
    const wrapper = mountTopBar();

    const fileInput = wrapper.find("input[type='file']");
    const testFile = new File(["project data"], "sample.vease", {
      type: "application/json",
    });

    Object.defineProperty(fileInput.element, "files", {
      value: [testFile],
      writable: true,
    });

    await fileInput.trigger("change");

    expect(openProject).toHaveBeenCalledWith(testFile);
  });

  test("ignores invalid non-vease file import", async () => {
    const wrapper = mountTopBar();

    const fileInput = wrapper.find("input[type='file']");
    const invalidFile = new File(["data"], "sample.png", { type: "image/png" });

    Object.defineProperty(fileInput.element, "files", {
      value: [invalidFile],
      writable: true,
    });

    await fileInput.trigger("change");

    expect(openProject).not.toHaveBeenCalled();
  });
});
