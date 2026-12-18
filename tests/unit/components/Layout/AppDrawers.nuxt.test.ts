import { beforeEach, describe, expect, test, vi } from "vitest";
import type DrawerManager from "@vease/components/Layout/DrawerManager.vue";
import type InfraConnected from "@ogw_front/components/InfraConnected.vue";
import { dropFiles } from "@vease_tests/utils/app_drawers_harness";
import { mockOpenProject } from "@vease_tests/utils/open_project_harness";
import { setupActivePinia } from "@vease_tests/utils";
import { useFeedbackStore } from "@ogw_front/stores/feedback";
import type { useOpenProject } from "@vease/composables/open_project";
import { useUserInterfaceStore } from "@vease/stores/user_interface";

vi.setConfig({ testTimeout: 10_000 });

vi.mock(import("@vease/composables/open_project"), () => ({
  useOpenProject: vi.fn<typeof useOpenProject>(),
}));

vi.mock(import("@ogw_front/components/InfraConnected.vue"), () => ({
  // oxlint-disable-next-line no-unsafe-type-assertion -- stub only implements the subset of InfraConnected this suite touches; defineComponent() can't be used here as it would reference the "vue" import from inside the hoisted vi.mock factory, which breaks at runtime
  default: {
    name: "InfraConnected",
    template: "<div><slot /></div>",
  } as unknown as typeof InfraConnected,
}));

vi.mock(import("@vease/components/Layout/DrawerManager.vue"), () => ({
  // oxlint-disable-next-line no-unsafe-type-assertion -- stub only implements the subset of DrawerManager this suite touches; defineComponent() can't be used here as it would reference the "vue" import from inside the hoisted vi.mock factory, which breaks at runtime
  default: {
    name: "DrawerManager",
    props: ["userInterfaceStore"],
    emits: ["files-dropped", "folders-dropped"],
    template: "<div />",
  } as unknown as typeof DrawerManager,
}));

describe("appdrawers component", () => {
  let openProject = mockOpenProject();

  beforeEach(() => {
    setupActivePinia();
    openProject = mockOpenProject();
  });

  test("dropping data files opens the import stepper", () => {
    dropFiles(["surface.og_tsf3d", "points.csv"]);
    const userInterfaceStore = useUserInterfaceStore();

    expect(userInterfaceStore.showStepper).toBe(true);
    expect(userInterfaceStore.droppedFiles.map((file) => file.name)).toStrictEqual([
      "surface.og_tsf3d",
      "points.csv",
    ]);
    expect(openProject).not.toHaveBeenCalled();
  });

  test("dropping a .vease file opens the project", () => {
    dropFiles(["My_Project.VEASE"]);

    expect(openProject).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ name: "My_Project.VEASE" }),
    );
    expect(useUserInterfaceStore().showStepper).toBe(false);
  });

  test("dropping a .vease file with other files warns and opens nothing", () => {
    dropFiles(["project.vease", "surface.og_tsf3d"]);

    expect(openProject).not.toHaveBeenCalled();
    expect(useUserInterfaceStore().showStepper).toBe(false);
    expect(useFeedbackStore().feedbacks.map((feedback) => feedback.type)).toStrictEqual([
      "warning",
    ]);
  });
});
